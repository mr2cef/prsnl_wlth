import { Prisma } from "@/generated/prisma/client";
import { groupBy } from "@/lib/utils";

export interface Holding {
  ticker: string;
  quantity: Prisma.Decimal;
  avgCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  /** Cost of the open quantity in the depot currency, at the trade-day rates. */
  depotCost: Prisma.Decimal;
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
  /** Currency of price and fees. */
  currency?: string;
  /** Rate to the depot currency on the trade date. */
  fxRate?: Prisma.Decimal;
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
 * - SELL: reduce quantity; avgCost stays unchanged (WACB rule), depotCost shrinks pro rata
 *   - SELL without prior BUY → skip (defensive)
 *   - SELL producing negative qty → skip (defensive)
 *   - SELL that closes position (qty = 0) → remove from map
 * - CASH_IN / CASH_OUT / DIVIDEND: ignored (no effect on holdings positions)
 */
export function computeHoldings(transactions: TxnInput[]): Map<string, Holding> {
  const holdings = new Map<string, Holding>();

  for (const txn of transactions) {
    if (txn.type === "BUY") {
      // Guard: BUY requires non-null ticker and quantity
      if (txn.ticker == null || txn.quantity == null) continue;

      const buyQty = txn.quantity;
      const buyPrice = txn.price;
      const buyFees = txn.fees;
      const current = holdings.get(txn.ticker);

      // effectiveCostPerShare = (qty * price + fees) / qty
      const effectiveCostPerShare = buyQty.times(buyPrice).plus(buyFees).dividedBy(buyQty);
      const buyDepotCost = buyQty
        .times(buyPrice)
        .plus(buyFees)
        .times(txn.fxRate ?? 1);

      if (!current || current.quantity.isZero()) {
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: buyQty,
          avgCost: effectiveCostPerShare,
          totalCost: buyQty.times(effectiveCostPerShare),
          depotCost: buyDepotCost,
        });
      } else {
        const newQty = current.quantity.plus(buyQty);
        const newTotalCost = current.totalCost.plus(buyQty.times(effectiveCostPerShare));
        const newAvgCost = newTotalCost.dividedBy(newQty);
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: newQty,
          avgCost: newAvgCost,
          totalCost: newTotalCost,
          depotCost: current.depotCost.plus(buyDepotCost),
        });
      }
    } else if (txn.type === "SELL") {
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
          depotCost: current.depotCost.times(newQty).dividedBy(current.quantity),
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

export interface CashFlows {
  /** Cash in the depot currency. Negative only if purchases exceed the deposits. */
  cash: Prisma.Decimal;
  /** Money put into the depot: net deposits, or net purchase cost if there are no deposits. */
  invested: Prisma.Decimal;
  /** All dividends received. */
  dividends: Prisma.Decimal;
}

export const NO_CASH_FLOWS: CashFlows = {
  cash: new Prisma.Decimal(0),
  invested: new Prisma.Decimal(0),
  dividends: new Prisma.Decimal(0),
};

/**
 * Depots that record deposits (CASH_IN) count deposits as invested capital and pay
 * trades from cash. Older depots without deposits count each purchase as money put in
 * and each sale as money taken out; their cash holds only dividends.
 */
export function investsFromDeposits(transactions: Pick<TxnInput, "type">[]): boolean {
  return transactions.some((t) => t.type === "CASH_IN");
}

/**
 * Applies one transaction to the cash flows. Amounts are converted with the
 * transaction's historical `fxRate` (1 when absent).
 *
 * - BUY:      cash -= qty * price + fees  (invested += … without deposits)
 * - SELL:     cash += qty * price - fees  (invested -= … without deposits)
 * - CASH_IN:  cash += price, CASH_OUT: cash -= price  (price holds the amount)
 * - DIVIDEND: cash += price
 */
export function applyCashFlow(flows: CashFlows, txn: TxnInput, fromDeposits: boolean): CashFlows {
  const fx = txn.fxRate ?? new Prisma.Decimal(1);
  const amount = txn.price.times(fx);
  const fees = txn.fees.times(fx);
  const tradeValue = (txn.quantity ?? new Prisma.Decimal(0)).times(amount);

  switch (txn.type) {
    case "CASH_IN":
      return { ...flows, cash: flows.cash.plus(amount), invested: flows.invested.plus(amount) };
    case "CASH_OUT":
      return { ...flows, cash: flows.cash.minus(amount), invested: flows.invested.minus(amount) };
    case "DIVIDEND":
      return { ...flows, cash: flows.cash.plus(amount), dividends: flows.dividends.plus(amount) };
    case "BUY":
    case "SELL": {
      // Cash spent (BUY) or received (SELL)
      const outflow = txn.type === "BUY" ? tradeValue.plus(fees) : tradeValue.minus(fees).negated();
      // Without deposits, a purchase counts as money put in and a sale as money taken out
      return fromDeposits
        ? { ...flows, cash: flows.cash.minus(outflow) }
        : { ...flows, invested: flows.invested.plus(outflow) };
    }
    default:
      return flows;
  }
}

export function computeCashFlows(transactions: TxnInput[]): CashFlows {
  const fromDeposits = investsFromDeposits(transactions);
  return transactions.reduce((flows, t) => applyCashFlow(flows, t, fromDeposits), NO_CASH_FLOWS);
}

export function computeCashBalance(transactions: TxnInput[]): Prisma.Decimal {
  return computeCashFlows(transactions).cash;
}

/** An open position of one ticker in one depot, in the listing currency. */
export interface DepotPositionValue {
  depotId: string;
  quantity: Prisma.Decimal;
  /** Cost in the depot currency at the trade-day rates. */
  depotCost: Prisma.Decimal;
  avgCost: Prisma.Decimal;
  totalCost: Prisma.Decimal;
  marketValue: Prisma.Decimal;
  pnl: Prisma.Decimal;
  /** Percent of totalCost; 0 for a position without cost. */
  pnlPct: Prisma.Decimal;
}

/**
 * Open positions of `ticker` per depot, valued at `price`. Closed positions are left out.
 *
 * @param transactions - Trades of the ticker across depots, sorted by date ASC
 */
export function positionsByDepot(
  transactions: Array<TxnInput & { depotId: string }>,
  ticker: string,
  price: Prisma.Decimal,
): DepotPositionValue[] {
  const byDepot = groupBy(transactions, (t) => t.depotId);
  return [...byDepot].flatMap(([depotId, txns]) => {
    const holding = computeHoldings(txns).get(ticker);
    if (!holding) return [];
    const marketValue = holding.quantity.times(price);
    const pnl = marketValue.minus(holding.totalCost);
    const pnlPct = holding.totalCost.isZero()
      ? new Prisma.Decimal(0)
      : pnl.dividedBy(holding.totalCost).times(100);
    const { quantity, avgCost, totalCost, depotCost } = holding;
    return [{ depotId, quantity, avgCost, totalCost, depotCost, marketValue, pnl, pnlPct }];
  });
}
