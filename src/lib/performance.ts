import {
  addDays,
  eachDayOfInterval,
  endOfDay,
  format,
  max,
  min,
  parseISO,
  startOfDay,
  subDays,
} from "date-fns";

import { type Prisma } from "@/generated/prisma/client";
import { filterByRange, type DateRange } from "@/lib/chart-range";
import { readSnapshot, saveSnapshot } from "@/lib/depot-snapshot";
import {
  convertPrices,
  tickersFrom,
  replayTimeline,
  firstChangedDay,
  timelineBasis,
  type BasisStep,
  type ChartPoint,
  type ListedPriceMap,
  type TimelineTransaction,
} from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { downloadOnce } from "@/lib/stock/download-once";
import { isoDay, loadTradeDayRates } from "@/lib/stock/fx-history";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

/** Recent days are recomputed on every call: their closes and FX rates may still change. */
const SETTLE_DAYS = 7;
/** Days computed in one go before other requests get a turn. */
const CHUNK_DAYS = 90;

/**
 * Loads the closes of the traded tickers from the cache, backfilling from Yahoo where it
 * is thin. Coverage counts from each ticker's first trade, not the depot's: a ticker
 * listed later than the depot started would otherwise look thin and be downloaded on
 * every request. A range Yahoo answered is not asked again for an hour.
 */
async function loadPrices(
  firstTrades: Map<string, Date>,
  from: Date,
  to: Date,
): Promise<ListedPriceMap> {
  const tickers = [...firstTrades.keys()];
  const prices: ListedPriceMap = new Map(tickers.map((t) => [t, new Map()]));
  if (tickers.length === 0) return prices;

  const select = { ticker: true, date: true, close: true, currency: true } as const;
  const addCloses = (rows: Prisma.PriceCacheGetPayload<{ select: typeof select }>[]) => {
    for (const { ticker, date, close, currency } of rows) {
      if (close != null) prices.get(ticker)?.set(isoDay(date), { close, currency });
    }
  };
  const readCloses = async (where: Prisma.PriceCacheWhereInput) =>
    addCloses(
      await prisma.priceCache.findMany({
        where: { ...where, date: { gte: from, lte: to } },
        select,
      }),
    );
  // The last close before the range carries in, so a range starts where the whole
  // timeline would be on that day, also after a gap in the closes
  const seeds = await Promise.all(
    tickers.map((ticker) =>
      prisma.priceCache.findFirst({
        where: { ticker, date: { lt: from }, close: { not: null } },
        orderBy: { date: "desc" },
        select,
      }),
    ),
  );
  addCloses(seeds.filter((row) => row != null));
  await readCloses({ ticker: { in: tickers } });

  for (const [ticker, firstTrade] of firstTrades) {
    const since = startOfDay(max([from, firstTrade]));
    if (since > to) continue;
    const sinceStr = isoDay(since);
    const closes = prices.get(ticker) ?? new Map();
    const cachedDays = [...closes.keys()].filter((d) => d >= sinceStr).length;
    if (!needsBackfill(cachedDays, since, to)) continue;
    try {
      await downloadOnce(`price:${ticker}:${sinceStr}:${isoDay(to)}`, async () => {
        await backfillPrices(ticker, since, to);
      });
      await readCloses({ ticker });
    } catch (err) {
      // Not fatal: the timeline carries the last known price
      console.warn(`[performance] backfill failed for ${ticker}:`, err);
    }
  }
  return prices;
}

/**
 * Rate lookup into the depot currency for every close, loaded per currency in one go.
 * All tickers of one currency share the day's rate, so each currency and day is looked
 * up once: a few thousand lookups instead of one per close.
 */
async function loadRates(prices: ListedPriceMap, depotCurrency: string) {
  const keyOf = (currency: string, day: string) => `${currency}:${day}`;
  const asDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
  const needed = new Map<string, { currency: string; date: Date }>();
  for (const closes of prices.values()) {
    for (const [day, { currency }] of closes) {
      const key = keyOf(currency, day);
      if (!needed.has(key)) needed.set(key, { currency, date: asDate(day) });
    }
  }
  const rateOn = await loadTradeDayRates(depotCurrency, [...needed.values()]);
  const rates = new Map(
    [...needed].map(([key, { currency, date }]) => [key, rateOn(currency, date)]),
  );
  return (currency: string, day: string) => rates.get(keyOf(currency, day)) ?? null;
}

/**
 * Daily performance timeline of a depot: transactions replayed against historical prices,
 * all amounts in the depot currency.
 *
 * @param transactions - All depot transactions
 * @param depotCurrency - Market values are converted into it at each day's rate
 * @param from - Optional start date for the range
 * @param to - Optional end date for the range
 */
async function computePerformanceTimeline(
  transactions: TimelineTransaction[],
  depotCurrency: string,
  from?: Date,
  to?: Date,
): Promise<ChartPoint[]> {
  if (transactions.length === 0) return [];

  const earliest = transactions.reduce((min, t) => (t.date < min ? t.date : min), new Date());
  const start = startOfDay(from ?? earliest);
  const end = to ?? new Date();
  if (start > end) return [];
  const prices = await loadPrices(tickersFrom(transactions, start), start, end);
  const converted = convertPrices(prices, await loadRates(prices, depotCurrency));
  return replayTimeline(transactions, eachDayOfInterval({ start, end }), converted);
}

const day = (date: Date) => format(date, "yyyy-MM-dd");
/**
 * A finished timeline is reused this long: dashboard, depot page and range switches ask
 * again within seconds, and the recent days would be recomputed each time. Today's
 * point may lag a quote refresh by this much; a new transaction changes the key.
 */
const REUSE_MS = 60_000;
const timelines = new Map<string, Promise<ChartPoint[]>>();

/** Drops reused timelines, so the next call reads DepotSnapshot again (load measurement). */
export function forgetTimelines(): void {
  timelines.clear();
}

/**
 * The whole timeline: stored days that still hold, the rest computed in chunks with a
 * pause in between, so a first computation does not block the server for seconds.
 * Settled days are stored.
 */
async function computeWithSnapshot(
  depot: { id: string; currency: string },
  transactions: TimelineTransaction[],
  basis: BasisStep[],
): Promise<ChartPoint[]> {
  const cached = await readSnapshot(depot.id);
  // Stored days before the first change of transactions, closes or FX rates still hold
  const cutoff = cached
    ? [firstChangedDay(cached.basis, basis), cached.staleFrom].filter((d) => d != null).sort()[0]
    : "";
  const stored = cached?.points.filter((p) => cutoff == null || p.date < cutoff) ?? [];

  const earliest = transactions.reduce((min, t) => (t.date < min ? t.date : min), new Date());
  const last = stored.at(-1);
  const start = last ? addDays(parseISO(last.date), 1) : startOfDay(earliest);
  const end = new Date();
  const fresh: ChartPoint[] = [];
  for (let from = start; from <= end; from = addDays(from, CHUNK_DAYS)) {
    if (fresh.length > 0) await new Promise((resolve) => setImmediate(resolve));
    const to = min([endOfDay(addDays(from, CHUNK_DAYS - 1)), end]);
    fresh.push(...(await computePerformanceTimeline(transactions, depot.currency, from, to)));
  }

  const timeline = [...stored, ...fresh];
  const settled = day(subDays(end, SETTLE_DAYS));
  const toStore = timeline.filter((p) => p.date <= settled);
  if (cutoff != null || toStore.length !== stored.length) {
    await saveSnapshot(depot.id, toStore, basis, cached?.staleFrom ?? null);
  }
  return timeline;
}

/**
 * Daily performance timeline of a depot, cached in DepotSnapshot. Calls for the same
 * depot and transactions share one computation, also for REUSE_MS after it finished.
 *
 * @param depot - Id and currency of the depot
 * @param transactions - All depot transactions
 * @param range - Inclusive "YYYY-MM-DD" bounds, open if missing
 */
export async function loadPerformanceTimeline(
  depot: { id: string; currency: string },
  transactions: TimelineTransaction[],
  range: DateRange = {},
): Promise<ChartPoint[]> {
  if (transactions.length === 0) return [];
  const basis = timelineBasis(transactions, depot.currency);
  // The basis after the last transaction: another set of transactions computes apart
  const key = `${depot.id}:${basis.at(-1)?.basis}`;
  let timeline = timelines.get(key);
  if (!timeline) {
    const computed = computeWithSnapshot(depot, transactions, basis);
    const forget = () => {
      if (timelines.get(key) === computed) timelines.delete(key);
    };
    computed.then(() => setTimeout(forget, REUSE_MS).unref(), forget);
    timelines.set(key, computed);
    timeline = computed;
  }
  return filterByRange(await timeline, range);
}
