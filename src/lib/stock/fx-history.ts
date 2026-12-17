import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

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

/** A range Yahoo answered is not asked again for this long, even if days stay missing. */
export const RETRY_AFTER_MS = 60 * 60 * 1000;
const answered = new Map<string, number>();
const running = new Map<string, Promise<void>>();

/**
 * Runs `download` for `key` (pair and range) unless Yahoo answered the same key within
 * RETRY_AFTER_MS; concurrent callers share one running download. Without it, a day
 * Yahoo has no rate for (before the pair's history, a long gap) would cause a full
 * download on every request. A failed download is not remembered, so the next request
 * tries again. Rejects with the download's error.
 */
export function downloadOnce(
  key: string,
  download: () => Promise<void>,
  now = Date.now(),
): Promise<void> {
  for (const [k, at] of answered) if (now - at >= RETRY_AFTER_MS) answered.delete(k);
  if (answered.has(key)) return Promise.resolve();
  const pending = running.get(key);
  if (pending) return pending;
  const started = download()
    .then(() => void answered.set(key, now))
    .finally(() => running.delete(key));
  running.set(key, started);
  return started;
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

/** Loads daily closes of the pair from Yahoo into FxRateHistory. */
async function backfillSeries(from: string, to: string, start: Date, end: Date): Promise<void> {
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
    const download = () => backfillSeries(from, to, since, end);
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

/**
 * Rates to `depotCurrency` on the days of dated amounts (trades, closes), loaded with one
 * query (and at most one Yahoo call) per currency. Returns a lookup; null means unknown.
 */
export async function loadTradeDayRates(
  depotCurrency: string,
  items: Array<{ currency: string; date: Date }>,
): Promise<(currency: string, date: Date) => number | null> {
  const byCurrency = new Map<string, Date[]>();
  for (const { currency, date } of items) {
    if (currency !== depotCurrency)
      byCurrency.set(currency, [...(byCurrency.get(currency) ?? []), date]);
  }
  const series = new Map(
    await Promise.all(
      [...byCurrency].map(async ([currency, dates]) => {
        const times = dates.map((d) => d.getTime());
        const start = new Date(Math.min(...times));
        const end = new Date(Math.max(...times));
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
