import { eachDayOfInterval, format, startOfDay, subDays } from "date-fns";

import { Prisma } from "@/generated/prisma/client";
import {
  replayTimeline,
  type ChartPoint,
  type PriceMap,
  type TimelineTransaction,
} from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

/** Look-back for the starting close, so a weekend or holiday at the start has a price. */
const SEED_DAYS = 14;

/** Loads the closes of the traded tickers from the cache, backfilling from Yahoo where it is thin. */
async function loadPrices(tickers: string[], from: Date, to: Date): Promise<PriceMap> {
  const prices: PriceMap = new Map(tickers.map((t) => [t, new Map()]));
  if (tickers.length === 0) return prices;

  const cached = await prisma.priceCache.findMany({
    where: { ticker: { in: tickers }, date: { gte: subDays(from, SEED_DAYS), lte: to } },
    select: { ticker: true, date: true, close: true },
  });
  for (const p of cached) {
    if (p.close != null) prices.get(p.ticker)?.set(format(p.date, "yyyy-MM-dd"), p.close);
  }

  const fromStr = format(from, "yyyy-MM-dd");
  for (const [ticker, closes] of prices) {
    const cachedDays = [...closes.keys()].filter((d) => d >= fromStr).length;
    if (!needsBackfill(cachedDays, from, to)) continue;
    try {
      for (const row of await backfillPrices(ticker, from, to)) {
        closes.set(format(row.date, "yyyy-MM-dd"), new Prisma.Decimal(row.close));
      }
    } catch (err) {
      // Not fatal: the timeline carries the last known price
      console.warn(`[performance] backfill failed for ${ticker}:`, err);
    }
  }
  return prices;
}

/**
 * Daily performance timeline of a depot: transactions replayed against historical prices.
 *
 * @param transactions - All depot transactions
 * @param depotCurrency - The depot's base currency (for display/context)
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
  return replayTimeline(transactions, eachDayOfInterval({ start, end }), prices);
}
