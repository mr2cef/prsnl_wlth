import { eachDayOfInterval, format, startOfDay, subDays } from "date-fns";

import { Prisma } from "@/generated/prisma/client";
import {
  convertPrices,
  replayTimeline,
  type ChartPoint,
  type PriceMap,
  type TimelineTransaction,
} from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { getFxSeries, rateOnOrBefore } from "@/lib/stock/fx-history";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

/** Look-back for the starting close, so a weekend or holiday at the start has a price. */
const SEED_DAYS = 14;

/**
 * Loads the closes of the traded tickers from the cache, backfilling from Yahoo where it
 * is thin, with the listing currency of each ticker.
 */
async function loadPrices(tickers: string[], from: Date, to: Date) {
  const prices: PriceMap = new Map(tickers.map((t) => [t, new Map()]));
  const currencyOf = new Map<string, string>();
  if (tickers.length === 0) return { prices, currencyOf };

  const cached = await prisma.priceCache.findMany({
    where: { ticker: { in: tickers }, date: { gte: subDays(from, SEED_DAYS), lte: to } },
    select: { ticker: true, date: true, close: true, currency: true },
  });
  for (const p of cached) {
    if (p.close == null) continue;
    prices.get(p.ticker)?.set(format(p.date, "yyyy-MM-dd"), p.close);
    currencyOf.set(p.ticker, p.currency);
  }

  const fromStr = format(from, "yyyy-MM-dd");
  for (const [ticker, closes] of prices) {
    const cachedDays = [...closes.keys()].filter((d) => d >= fromStr).length;
    if (!needsBackfill(cachedDays, from, to)) continue;
    try {
      for (const row of await backfillPrices(ticker, from, to)) {
        closes.set(format(row.date, "yyyy-MM-dd"), new Prisma.Decimal(row.close));
        currencyOf.set(ticker, row.currency);
      }
    } catch (err) {
      // Not fatal: the timeline carries the last known price
      console.warn(`[performance] backfill failed for ${ticker}:`, err);
    }
  }
  return { prices, currencyOf };
}

/** Daily rate lookup from each listing currency into the depot currency. */
async function loadRates(currencies: Set<string>, depotCurrency: string, from: Date, to: Date) {
  const foreign = [...currencies].filter((c) => c !== depotCurrency);
  const series = new Map(
    await Promise.all(
      foreign.map(async (c) => [c, await getFxSeries(c, depotCurrency, from, to)] as const),
    ),
  );
  return (currency: string, day: string): number | null => {
    if (currency === depotCurrency) return 1;
    const s = series.get(currency);
    return s ? rateOnOrBefore(s, new Date(`${day}T00:00:00.000Z`)) : null;
  };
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
  const { prices, currencyOf } = await loadPrices(tickers, start, end);
  const rateOn = await loadRates(
    new Set(currencyOf.values()),
    depotCurrency,
    subDays(start, SEED_DAYS),
    end,
  );
  const converted = convertPrices(prices, currencyOf, rateOn);
  return replayTimeline(transactions, eachDayOfInterval({ start, end }), converted);
}
