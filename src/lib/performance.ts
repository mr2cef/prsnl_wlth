import { eachDayOfInterval, format } from "date-fns";

import {
  replayTimeline,
  type ChartPoint,
  type PriceMap,
  type TimelineTransaction,
} from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

/** Loads the closes of the traded tickers from the cache, backfilling from Yahoo where it is thin. */
async function loadPrices(tickers: string[], days: Date[]): Promise<PriceMap> {
  const prices: PriceMap = new Map(tickers.map((t) => [t, new Map()]));
  if (tickers.length === 0) return prices;

  const from = days[0];
  const to = days[days.length - 1];
  const cached = await prisma.priceCache.findMany({
    where: { ticker: { in: tickers }, date: { gte: from, lte: to } },
    select: { ticker: true, date: true, close: true },
  });
  for (const p of cached) {
    if (p.close != null)
      prices.get(p.ticker)?.set(format(p.date, "yyyy-MM-dd"), p.close.toNumber());
  }

  for (const [ticker, closes] of prices) {
    const cachedDays = days.filter((d) => closes.has(format(d, "yyyy-MM-dd"))).length;
    if (!needsBackfill(cachedDays, from, to)) continue;
    try {
      for (const row of await backfillPrices(ticker, from, to)) {
        closes.set(format(row.date, "yyyy-MM-dd"), row.close);
      }
    } catch (err) {
      // Not fatal: the timeline uses the prices it has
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

  const start = from ?? new Date(Math.min(...transactions.map((t) => t.date.getTime())));
  const end = to ?? new Date();
  if (start > end) return [];

  const days = eachDayOfInterval({ start, end });
  const tickers = [
    ...new Set(
      transactions.flatMap((t) =>
        (t.type === "BUY" || t.type === "SELL") && t.ticker != null ? [t.ticker] : [],
      ),
    ),
  ];
  return replayTimeline(transactions, days, await loadPrices(tickers, days));
}
