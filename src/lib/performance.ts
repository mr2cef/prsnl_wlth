import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import YahooFinance from 'yahoo-finance2';
import { eachDayOfInterval, format } from 'date-fns';

const yf = new YahooFinance();

export interface ChartPoint {
  date: string;           // ISO date string "YYYY-MM-DD"
  investedCapital: number; // Decimal -> number at serialization
  stockHoldings: number;   // Current market value of stock positions
  cashBalance: number;     // Running cash balance (clamped >= 0 for chart rendering)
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
        .filter((t) => (t.type === 'BUY' || t.type === 'SELL') && t.ticker != null)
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
        const dateStr = format(p.date, 'yyyy-MM-dd');
        priceMap.set(`${p.ticker}:${dateStr}`, p.close.toNumber());
      }
    }

    // Step 2: Identify tickers with missing historical data and backfill from Yahoo
    for (const ticker of allTickers) {
      // Check coverage for this ticker — backfill if less than 80% of trading days
      // (weekends/holidays mean ~70% of calendar days have prices normally)
      const coveredDays = days.filter((d) =>
        priceMap.has(`${ticker}:${format(d, 'yyyy-MM-dd')}`),
      ).length;
      const coverageRatio = days.length > 0 ? coveredDays / days.length : 1;

      if (coverageRatio < 0.5) {
        try {
          const historical = await yf.historical(ticker, {
            period1: rangeStart,
            period2: rangeEnd,
            interval: '1d',
          });

          if (historical.length > 0) {
            // Upsert into PriceCache for future requests
            const priceData = historical.map((row) => ({
              ticker,
              date: new Date(row.date),
              open: row.open != null ? new Prisma.Decimal(row.open) : null,
              high: row.high != null ? new Prisma.Decimal(row.high) : null,
              low: row.low != null ? new Prisma.Decimal(row.low) : null,
              close: row.close != null ? new Prisma.Decimal(row.close) : null,
              volume: row.volume ?? null,
              currency: depotCurrency, // TODO: multi-currency FX conversion for market value
            }));

            // Batch upsert in a single transaction — ~750 writes become one DB round-trip
            // (SQLite adapter doesn't support skipDuplicates in createMany)
            await prisma.$transaction(
              priceData.map((row) =>
                prisma.priceCache.upsert({
                  where: { ticker_date: { ticker: row.ticker, date: row.date } },
                  update: {},
                  create: row,
                }),
              ),
            );

            // Add to the in-memory price map
            for (const row of historical) {
              if (row.close != null) {
                const dateStr = format(new Date(row.date), 'yyyy-MM-dd');
                priceMap.set(`${ticker}:${dateStr}`, row.close);
              }
            }
          }
        } catch {
          // Yahoo failed for this ticker — skip silently
        }
      }
    }
  }

  // Step 3: Incremental replay loop
  // Sort transactions by date ASC (should already be, but ensure)
  const sortedTxns = [...transactions].sort(
    (a, b) => a.date.getTime() - b.date.getTime(),
  );

  // Determine if depot uses explicit cash tracking (has CASH_IN transactions)
  const hasCashInTxns = sortedTxns.some((t) => t.type === 'CASH_IN');

  const runningHoldings = new Map<string, Prisma.Decimal>();
  let investedCapital = new Prisma.Decimal(0);
  let cashBalance = new Prisma.Decimal(0);
  let dividendAccumulated = new Prisma.Decimal(0);
  let txnIdx = 0;

  const points: ChartPoint[] = [];

  for (const day of days) {
    const dayEnd = new Date(day);
    dayEnd.setHours(23, 59, 59, 999);

    // Advance transaction pointer, applying all transactions with date <= day
    while (txnIdx < sortedTxns.length && sortedTxns[txnIdx].date <= dayEnd) {
      const txn = sortedTxns[txnIdx];
      const fxRate = txn.fxRate;

      if (txn.type === 'CASH_IN') {
        cashBalance = cashBalance.plus(txn.price.times(fxRate));
        investedCapital = investedCapital.plus(txn.price.times(fxRate));
      } else if (txn.type === 'CASH_OUT') {
        cashBalance = cashBalance.minus(txn.price.times(fxRate));
        investedCapital = investedCapital.minus(txn.price.times(fxRate));
      } else if (txn.type === 'BUY' && txn.ticker != null && txn.quantity != null) {
        // Add to holdings quantity
        const current = runningHoldings.get(txn.ticker) ?? new Prisma.Decimal(0);
        runningHoldings.set(txn.ticker, current.plus(txn.quantity));
        // Cash decreases by cost + fees
        cashBalance = cashBalance
          .minus(txn.quantity.times(txn.price).times(fxRate))
          .minus(txn.fees.times(fxRate));
        // Only track investedCapital from BUY if no CASH_IN exists (legacy depot)
        if (!hasCashInTxns) {
          investedCapital = investedCapital
            .plus(txn.quantity.times(txn.price).times(fxRate))
            .plus(txn.fees.times(fxRate));
        }
      } else if (txn.type === 'SELL' && txn.ticker != null && txn.quantity != null) {
        // Reduce holdings quantity
        const current = runningHoldings.get(txn.ticker) ?? new Prisma.Decimal(0);
        const newQty = current.minus(txn.quantity);
        if (newQty.isZero() || newQty.isNegative()) {
          runningHoldings.delete(txn.ticker);
        } else {
          runningHoldings.set(txn.ticker, newQty);
        }
        // Cash increases by proceeds - fees
        cashBalance = cashBalance
          .plus(txn.quantity.times(txn.price).times(fxRate))
          .minus(txn.fees.times(fxRate));
        // Only track investedCapital from SELL if no CASH_IN exists (legacy depot)
        if (!hasCashInTxns) {
          investedCapital = investedCapital
            .minus(txn.quantity.times(txn.price).times(fxRate))
            .plus(txn.fees.times(fxRate));
        }
      } else if (txn.type === 'DIVIDEND') {
        // Accumulate dividend income: price field holds the total dividend amount
        dividendAccumulated = dividendAccumulated.plus(txn.price.times(fxRate));
        // Dividends add to cash balance
        cashBalance = cashBalance.plus(txn.price.times(fxRate));
      }

      txnIdx++;
    }

    // Compute stock market value for this day
    const dateStr = format(day, 'yyyy-MM-dd');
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

    const clampedCash = Prisma.Decimal.max(cashBalance, new Prisma.Decimal(0));
    points.push({
      date: dateStr,
      investedCapital: investedCapital.toNumber(),
      stockHoldings: marketValue.toNumber(),
      cashBalance: clampedCash.toNumber(),
      totalDepotValue: marketValue.plus(clampedCash).toNumber(),
      dividendAccumulated: dividendAccumulated.toNumber(),
    });
  }

  return points;
}
