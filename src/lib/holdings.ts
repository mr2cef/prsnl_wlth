import { Prisma } from '@/generated/prisma/client';

export interface Holding {
  ticker: string;
  quantity: Prisma.Decimal;
  avgCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
}

/**
 * Input record for both stock transactions (BUY/SELL) and cash transactions
 * (CASH_IN, CASH_OUT, DIVIDEND).
 *
 * - ticker: stock symbol — required for BUY/SELL; null for CASH_IN/CASH_OUT/DIVIDEND
 * - quantity: share count — required for BUY/SELL; null for CASH_IN/CASH_OUT/DIVIDEND
 * - price: cost per share for BUY/SELL; cash amount for CASH_IN/CASH_OUT/DIVIDEND
 * - fees: brokerage fees for BUY/SELL; 0 for cash transaction types
 */
export interface TxnInput {
  ticker: string | null;
  type: string; // 'BUY' | 'SELL' | 'CASH_IN' | 'CASH_OUT' | 'DIVIDEND'
  quantity: Prisma.Decimal | null;
  price: Prisma.Decimal;
  fees: Prisma.Decimal;
}

/**
 * Compute current holdings using the weighted average cost basis (WACB) method.
 *
 * @param transactions - Array of transactions sorted by date ASC (caller must sort).
 * @returns Map of ticker -> Holding for all open (non-zero quantity) positions.
 *
 * Rules:
 * - BUY: effectiveCostPerShare = (qty * price + fees) / qty
 *   - First BUY: set holding directly
 *   - Subsequent BUY: newAvgCost = (totalCost + buyQty * effectiveCostPerShare) / newQty
 * - SELL: reduce quantity; avgCost stays unchanged (WACB rule)
 *   - SELL without prior BUY → skip (defensive)
 *   - SELL producing negative qty → skip (defensive)
 *   - SELL that closes position (qty = 0) → remove from map
 * - CASH_IN / CASH_OUT / DIVIDEND: ignored (no effect on holdings positions)
 */
export function computeHoldings(
  transactions: TxnInput[],
): Map<string, Holding> {
  const holdings = new Map<string, Holding>();

  for (const txn of transactions) {
    if (txn.type === 'BUY') {
      // Guard: BUY requires non-null ticker and quantity
      if (txn.ticker == null || txn.quantity == null) continue;

      const buyQty = txn.quantity;
      const buyPrice = txn.price;
      const buyFees = txn.fees;
      const current = holdings.get(txn.ticker);

      // effectiveCostPerShare = (qty * price + fees) / qty
      const effectiveCostPerShare = buyQty
        .times(buyPrice)
        .plus(buyFees)
        .dividedBy(buyQty);

      if (!current || current.quantity.isZero()) {
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: buyQty,
          avgCost: effectiveCostPerShare,
          totalCost: buyQty.times(effectiveCostPerShare),
        });
      } else {
        const newQty = current.quantity.plus(buyQty);
        const newTotalCost = current.totalCost.plus(
          buyQty.times(effectiveCostPerShare),
        );
        const newAvgCost = newTotalCost.dividedBy(newQty);
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: newQty,
          avgCost: newAvgCost,
          totalCost: newTotalCost,
        });
      }
    } else if (txn.type === 'SELL') {
      // Guard: SELL requires non-null ticker and quantity
      if (txn.ticker == null || txn.quantity == null) continue;

      const current = holdings.get(txn.ticker);

      // Defensive: no prior BUY — skip
      if (!current) continue;

      const newQty = current.quantity.minus(txn.quantity);

      // Defensive: oversell produces negative quantity — skip
      if (newQty.isNegative()) continue;

      if (newQty.isZero()) {
        // Position fully closed — remove from map
        holdings.delete(txn.ticker);
      } else {
        // avgCost stays unchanged on SELL (core WACB rule)
        holdings.set(txn.ticker, {
          ...current,
          quantity: newQty,
          totalCost: newQty.times(current.avgCost),
        });
      }
    }
    // CASH_IN, CASH_OUT, DIVIDEND: no effect on stock holdings positions
  }

  // Safety net: filter out any remaining zero-quantity holdings
  for (const [ticker, h] of holdings) {
    if (h.quantity.isZero()) holdings.delete(ticker);
  }

  return holdings;
}

/**
 * Compute the cash balance from all transactions.
 *
 * Cash flow rules:
 * - BUY:      cash -= (qty * price + fees)   [buying stock depletes cash]
 * - SELL:     cash += (qty * price - fees)   [selling stock replenishes cash]
 * - CASH_IN:  cash += price                  [price field stores deposit amount]
 * - CASH_OUT: cash -= price                  [price field stores withdrawal amount]
 * - DIVIDEND: cash += price                  [price field stores dividend amount received]
 *
 * @param transactions - Array of all transactions for a depot (any order).
 * @returns Net cash balance as Prisma.Decimal.
 */
export function computeCashBalance(transactions: TxnInput[]): Prisma.Decimal {
  let cash = new Prisma.Decimal(0);

  for (const txn of transactions) {
    const qty = txn.quantity ?? new Prisma.Decimal(0);

    if (txn.type === 'BUY') {
      // Cost = qty * price + fees (subtracted from cash)
      cash = cash.minus(qty.times(txn.price)).minus(txn.fees);
    } else if (txn.type === 'SELL') {
      // Proceeds = qty * price - fees (added to cash)
      cash = cash.plus(qty.times(txn.price)).minus(txn.fees);
    } else if (txn.type === 'CASH_IN' || txn.type === 'DIVIDEND') {
      // price field holds the cash amount received
      cash = cash.plus(txn.price);
    } else if (txn.type === 'CASH_OUT') {
      // price field holds the cash amount withdrawn
      cash = cash.minus(txn.price);
    }
  }

  return cash;
}
