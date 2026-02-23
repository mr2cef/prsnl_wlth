import { Prisma } from '@/generated/prisma/client';

export interface Holding {
  ticker: string;
  quantity: Prisma.Decimal;
  avgCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
}

export interface TxnInput {
  ticker: string;
  type: string; // 'BUY' | 'SELL'
  quantity: Prisma.Decimal;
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
 */
export function computeHoldings(
  transactions: TxnInput[],
): Map<string, Holding> {
  const holdings = new Map<string, Holding>();

  for (const txn of transactions) {
    const current = holdings.get(txn.ticker);

    if (txn.type === 'BUY') {
      const buyQty = txn.quantity;
      const buyPrice = txn.price;
      const buyFees = txn.fees;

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
  }

  // Safety net: filter out any remaining zero-quantity holdings
  for (const [ticker, h] of holdings) {
    if (h.quantity.isZero()) holdings.delete(ticker);
  }

  return holdings;
}
