import { eachDayOfInterval, max, startOfDay, subDays } from "date-fns";

import { type Prisma } from "@/generated/prisma/client";
import {
  convertPrices,
  firstTradeByTicker,
  replayTimeline,
  type ChartPoint,
  type ListedPriceMap,
  type TimelineTransaction,
} from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { downloadOnce } from "@/lib/stock/download-once";
import { isoDay, loadTradeDayRates } from "@/lib/stock/fx-history";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

/** Look-back for the starting close, so a weekend or holiday at the start has a price. */
const SEED_DAYS = 14;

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

  const readCloses = async (where: Prisma.PriceCacheWhereInput) => {
    const rows = await prisma.priceCache.findMany({
      where: { ...where, date: { gte: subDays(from, SEED_DAYS), lte: to } },
      select: { ticker: true, date: true, close: true, currency: true },
    });
    for (const { ticker, date, close, currency } of rows) {
      if (close != null) prices.get(ticker)?.set(isoDay(date), { close, currency });
    }
  };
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
export async function computePerformanceTimeline(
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
  const prices = await loadPrices(firstTradeByTicker(transactions), start, end);
  const converted = convertPrices(prices, await loadRates(prices, depotCurrency));
  return replayTimeline(transactions, eachDayOfInterval({ start, end }), converted);
}
