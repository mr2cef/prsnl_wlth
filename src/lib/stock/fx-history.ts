import { Prisma } from "@/generated/prisma/client";
import { discardSnapshots } from "@/lib/depot-snapshot";
import { prisma } from "@/lib/prisma";

import { downloadOnce } from "./download-once";
import { needsBackfill } from "./price-history";
import { yahoo } from "./yahoo-client";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** A rate may be this many days old: weekends and holidays have no close. */
export const MAX_FX_GAP_DAYS = 7;

/** "YYYY-MM-DD" of a UTC date, the key of a daily rate. */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The trading day of a Yahoo bar. FX bars start at midnight London time, which is
 * 23:00 UTC of the previous day in summer, so the UTC date would be one day early.
 */
export function tradingDay(barStart: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(barStart);
}

/** Daily rates of one currency pair, keyed by isoDay. */
export type FxSeries = Map<string, number>;

/**
 * The rate on `day`, or the last one before it within MAX_FX_GAP_DAYS; null if there
 * is none. Pure, so the timeline can look up every day without a query.
 */
export function rateOnOrBefore(series: FxSeries, day: Date): number | null {
  for (let back = 0; back <= MAX_FX_GAP_DAYS; back++) {
    const rate = series.get(isoDay(new Date(day.getTime() - back * MS_PER_DAY)));
    if (rate != null) return rate;
  }
  return null;
}

async function readSeries(from: string, to: string, start: Date, end: Date): Promise<FxSeries> {
  const rows = await prisma.fxRateHistory.findMany({
    where: { fromCurrency: from, toCurrency: to, date: { gte: start, lte: end } },
    select: { date: true, rate: true },
  });
  return new Map(rows.map((r) => [isoDay(r.date), r.rate.toNumber()]));
}

/**
 * Loads daily closes of the pair from Yahoo into FxRateHistory. Stored timelines of depots
 * in `to` are outdated from the first rate that is new or different from `known`; closes
 * convert by their listing currency, so any depot in `to` may use the pair.
 */
async function backfillSeries(
  from: string,
  to: string,
  start: Date,
  end: Date,
  known: FxSeries,
): Promise<void> {
  const { meta, quotes } = await yahoo.chart(`${from}${to}=X`, {
    period1: start,
    period2: new Date(end.getTime() + MS_PER_DAY),
    interval: "1d",
  });
  // Today's bar is still open: its close is the live rate, not the day's close
  const today = tradingDay(new Date(), meta.exchangeTimezoneName);
  const closes = quotes.flatMap((q) => {
    const day = tradingDay(q.date, meta.exchangeTimezoneName);
    return q.close != null && day < today
      ? [{ date: new Date(`${day}T00:00:00.000Z`), rate: q.close }]
      : [];
  });
  await prisma.$transaction(
    closes.map(({ date, rate }) =>
      prisma.fxRateHistory.upsert({
        where: { fromCurrency_toCurrency_date: { fromCurrency: from, toCurrency: to, date } },
        create: { fromCurrency: from, toCurrency: to, date, rate: new Prisma.Decimal(rate) },
        update: { rate: new Prisma.Decimal(rate) },
      }),
    ),
  );
  const firstChange = closes.find(({ date, rate }) => known.get(isoDay(date)) !== rate);
  if (firstChange) await discardSnapshots({ currency: to }, firstChange.date);
}

/**
 * Daily rates `from` → `to` between start and end, loading missing history from Yahoo
 * when the cache is sparse or one of the `required` days has no rate.
 * Starts MAX_FX_GAP_DAYS early so the first day can fall back to the previous close.
 * The same pair and range is downloaded at most once per RETRY_AFTER_MS (`downloadOnce`).
 * A failed download is not fatal: the cache is returned and lookups yield null.
 */
export async function getFxSeries(
  from: string,
  to: string,
  start: Date,
  end: Date,
  required: Date[] = [],
): Promise<FxSeries> {
  const since = new Date(start.getTime() - MAX_FX_GAP_DAYS * MS_PER_DAY);
  let series = await readSeries(from, to, since, end);
  // A past day needs its own close once later closes could exist; a fallback to an
  // earlier one is only fine for weekends, holidays and today
  const today = isoDay(new Date());
  const latest = [...series.keys()].sort().at(-1) ?? "";
  // No rate at all (before the pair's history, a long gap): asking again soon rarely helps
  const missing = required.some((day) => rateOnOrBefore(series, day) == null);
  // A recent past day whose close is not cached yet: always ask, or an earlier day's
  // close would be stored as its rate
  const awaitingClose = required.some((day) => {
    const key = isoDay(day);
    return !series.has(key) && key < today && latest < key;
  });
  if (awaitingClose || missing || needsBackfill(series.size, since, end)) {
    const download = () => backfillSeries(from, to, since, end, series);
    try {
      await (awaitingClose
        ? download()
        : downloadOnce(`${from}${to}:${isoDay(since)}:${isoDay(end)}`, download));
      series = await readSeries(from, to, since, end);
    } catch (err) {
      console.error(`[fx-history] backfill failed for ${from}${to}:`, err);
    }
  }
  return series;
}

/** Earliest and latest of a non-empty list; a loop, as spreading into Math.min overflows the stack. */
export function dateBounds(dates: Date[]): { start: Date; end: Date } {
  let min = dates[0].getTime();
  let max = min;
  for (const date of dates) {
    const time = date.getTime();
    if (time < min) min = time;
    if (time > max) max = time;
  }
  return { start: new Date(min), end: new Date(max) };
}

/**
 * Rates to `depotCurrency` on the days of dated amounts (trades, closes), loaded with one
 * query (and at most one Yahoo call) per currency. Returns a lookup; null means unknown.
 */
export async function loadTradeDayRates(
  depotCurrency: string,
  items: Array<{ currency: string; date: Date }>,
): Promise<(currency: string, date: Date) => number | null> {
  // Push in place: a timeline passes one item per close, tens of thousands of them
  const byCurrency = new Map<string, Date[]>();
  for (const { currency, date } of items) {
    if (currency === depotCurrency) continue;
    const dates = byCurrency.get(currency);
    if (dates) dates.push(date);
    else byCurrency.set(currency, [date]);
  }
  const series = new Map(
    await Promise.all(
      [...byCurrency].map(async ([currency, dates]) => {
        const { start, end } = dateBounds(dates);
        return [currency, await getFxSeries(currency, depotCurrency, start, end, dates)] as const;
      }),
    ),
  );
  return (currency, date) => {
    if (currency === depotCurrency) return 1;
    const s = series.get(currency);
    return s ? rateOnOrBefore(s, date) : null;
  };
}
