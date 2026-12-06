import { eachDayOfInterval, format, startOfDay, subDays } from "date-fns";

import { Prisma } from "@/generated/prisma/client";
import {
  convertPrices,
  replayTimeline,
  type ChartPoint,
  type ListedPriceMap,
  type TimelineTransaction,
} from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { loadTradeDayRates } from "@/lib/stock/fx-history";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

/** Look-back for the starting close, so a weekend or holiday at the start has a price. */
const SEED_DAYS = 14;

/** Loads the closes of the traded tickers from the cache, backfilling from Yahoo where it is thin. */
async function loadPrices(tickers: string[], from: Date, to: Date): Promise<ListedPriceMap> {
  const prices: ListedPriceMap = new Map(tickers.map((t) => [t, new Map()]));
  if (tickers.length === 0) return prices;

  const cached = await prisma.priceCache.findMany({
    where: { ticker: { in: tickers }, date: { gte: subDays(from, SEED_DAYS), lte: to } },
    select: { ticker: true, date: true, close: true, currency: true },
  });
  for (const { ticker, date, close, currency } of cached) {
    if (close != null) prices.get(ticker)?.set(format(date, "yyyy-MM-dd"), { close, currency });
  }

  const fromStr = format(from, "yyyy-MM-dd");
  for (const [ticker, closes] of prices) {
    const cachedDays = [...closes.keys()].filter((d) => d >= fromStr).length;
    if (!needsBackfill(cachedDays, from, to)) continue;
    try {
      for (const { date, close, currency } of await backfillPrices(ticker, from, to)) {
        closes.set(format(date, "yyyy-MM-dd"), { close: new Prisma.Decimal(close), currency });
      }
    } catch (err) {
      // Not fatal: the timeline carries the last known price
      console.warn(`[performance] backfill failed for ${ticker}:`, err);
    }
  }
  return prices;
}

/** Rate lookup into the depot currency for every close, loaded per currency in one go. */
async function loadRates(prices: ListedPriceMap, depotCurrency: string) {
  const asDate = (day: string) => new Date(`${day}T00:00:00.000Z`);
  const items = [...prices.values()].flatMap((closes) =>
    [...closes].map(([day, { currency }]) => ({ currency, date: asDate(day) })),
  );
  const rateOn = await loadTradeDayRates(depotCurrency, items);
  return (currency: string, day: string) => rateOn(currency, asDate(day));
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
  const tickers = [
    ...new Set(
      transactions.flatMap((t) =>
        (t.type === "BUY" || t.type === "SELL") && t.ticker != null ? [t.ticker] : [],
      ),
    ),
  ];
  const prices = await loadPrices(tickers, start, end);
  const converted = convertPrices(prices, await loadRates(prices, depotCurrency));
  return replayTimeline(transactions, eachDayOfInterval({ start, end }), converted);
}
