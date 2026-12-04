import { eachDayOfInterval, format } from "date-fns";

import { Prisma } from "@/generated/prisma/client";
import { applyCashFlow, investsFromDeposits, NO_CASH_FLOWS } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";
import { backfillPrices, needsBackfill } from "@/lib/stock/price-history";

export interface ChartPoint {
  date: string; // ISO date string "YYYY-MM-DD"
  investedCapital: number; // Decimal -> number at serialization
  stockHoldings: number; // Current market value of stock positions
  cashBalance: number; // Running cash balance (clamped >= 0 for chart rendering)
  totalDepotValue: number; // stockHoldings + cashBalance
  dividendAccumulated: number; // Running total of dividend income received
}

/** Transaction with date field for timeline replay */
interface TimelineTransaction {
  ticker: string | null;
  type: string; // 'BUY' | 'SELL' | 'CASH_IN' | 'CASH_OUT' | 'DIVIDEND'
  date: Date;
  quantity: Prisma.Decimal | null;
  price: Prisma.Decimal;
  fees: Prisma.Decimal;
  fxRate: Prisma.Decimal;
}

/**
 * Compute a daily performance timeline by replaying transaction history
 * against historical prices. Returns an array of ChartPoints with
 * {date, investedCapital, marketValue} for each day.
 *
 * Uses an efficient O(days + transactions) incremental replay — not
 * a naive per-day recomputation.
 *
 * @param transactions - All depot transactions sorted by date ASC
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

  const rangeStart = from ?? transactions[0].date;
  const rangeEnd = to ?? new Date();

  // Ensure rangeStart <= rangeEnd
  if (rangeStart > rangeEnd) return [];

  // Extract unique tickers from BUY/SELL transactions
  const allTickers = [
    ...new Set(
      transactions
        .filter((t) => (t.type === "BUY" || t.type === "SELL") && t.ticker != null)
        .map((t) => t.ticker as string),
    ),
  ];

  // Step 1: Batch-fetch PriceCache for all tickers in the date range (skip if cash-only depot)
  const priceMap = new Map<string, number>();
  const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });

  if (allTickers.length > 0) {
    const cachedPrices = await prisma.priceCache.findMany({
      where: {
        ticker: { in: allTickers },
        date: { gte: rangeStart, lte: rangeEnd },
      },
      select: { ticker: true, date: true, close: true, currency: true },
    });

    // Build price map: "TICKER:YYYY-MM-DD" -> close price as number
    for (const p of cachedPrices) {
      if (p.close != null) {
        const dateStr = format(p.date, "yyyy-MM-dd");
        priceMap.set(`${p.ticker}:${dateStr}`, p.close.toNumber());
      }
    }

    // Step 2: Backfill tickers the cache does not cover
    for (const ticker of allTickers) {
      const cachedDays = days.filter((d) =>
        priceMap.has(`${ticker}:${format(d, "yyyy-MM-dd")}`),
      ).length;
      if (!needsBackfill(cachedDays, rangeStart, rangeEnd)) continue;
      try {
        for (const row of await backfillPrices(ticker, rangeStart, rangeEnd)) {
          priceMap.set(`${ticker}:${format(row.date, "yyyy-MM-dd")}`, row.close);
        }
      } catch (err) {
        // Not fatal: the timeline uses the prices it has
        console.warn(`[performance] backfill failed for ${ticker}:`, err);
      }
    }
  }

  // Step 3: Incremental replay loop
  // Sort transactions by date ASC (should already be, but ensure)
  const sortedTxns = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());

  // Determine if depot uses explicit cash tracking (has CASH_IN transactions)
  const fromDeposits = investsFromDeposits(sortedTxns);

  const runningHoldings = new Map<string, Prisma.Decimal>();
  let flows = NO_CASH_FLOWS;
  let txnIdx = 0;

  const points: ChartPoint[] = [];

  for (const day of days) {
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    // Apply all transactions up to and including this day
    while (txnIdx < sortedTxns.length && sortedTxns[txnIdx].date <= dayEnd) {
      const txn = sortedTxns[txnIdx];
      flows = applyCashFlow(flows, txn, fromDeposits);
      if (txn.ticker != null && txn.quantity != null) {
        const current = runningHoldings.get(txn.ticker) ?? new Prisma.Decimal(0);
        if (txn.type === "BUY") {
          runningHoldings.set(txn.ticker, current.plus(txn.quantity));
        } else if (txn.type === "SELL") {
          const remaining = current.minus(txn.quantity);
          if (remaining.isPositive() && !remaining.isZero()) {
            runningHoldings.set(txn.ticker, remaining);
          } else {
            runningHoldings.delete(txn.ticker);
          }
        }
      }
      txnIdx++;
    }

    // Compute stock market value for this day
    const dateStr = format(day, "yyyy-MM-dd");
    let allPricesAvailable = true;
    let marketValue = new Prisma.Decimal(0);

    // If no holdings, market value is 0 and all prices are trivially available
    if (runningHoldings.size > 0) {
      for (const [ticker, qty] of runningHoldings) {
        const price = priceMap.get(`${ticker}:${dateStr}`);
        if (price == null) {
          allPricesAvailable = false;
          break;
        }
        marketValue = marketValue.plus(qty.times(new Prisma.Decimal(price)));
      }
    }

    // Skip days with missing prices for any held ticker
    if (!allPricesAvailable) continue;

    // Clamped for the stacked chart only; the total uses the real balance
    const clampedCash = Prisma.Decimal.max(flows.cash, 0);
    points.push({
      date: dateStr,
      investedCapital: flows.invested.toNumber(),
      stockHoldings: marketValue.toNumber(),
      cashBalance: clampedCash.toNumber(),
      totalDepotValue: marketValue.plus(flows.cash).toNumber(),
      dividendAccumulated: flows.dividends.toNumber(),
    });
  }

  return points;
}
