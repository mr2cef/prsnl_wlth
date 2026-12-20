import { createHash } from "node:crypto";

import { addDays, format, parseISO } from "date-fns";

import { Prisma } from "@/generated/prisma/client";
import { applyCashFlow, investsFromDeposits, NO_CASH_FLOWS, type TxnInput } from "@/lib/holdings";

export interface ChartPoint {
  date: string; // ISO date string "YYYY-MM-DD"
  investedCapital: number; // Decimal -> number at serialization
  stockHoldings: number; // Current market value of stock positions
  cashBalance: number; // Running cash balance (clamped >= 0 for chart rendering)
  totalDepotValue: number; // stockHoldings + cashBalance
  dividendAccumulated: number; // Running total of dividend income received
  /** Held tickers without any close yet, valued at their trade price; absent if none. */
  atCost?: string[];
}

export type TimelineTransaction = TxnInput & { date: Date };

/** Daily closes per ticker: ticker -> "YYYY-MM-DD" -> close. May start before the first day. */
export type PriceMap = Map<string, Map<string, Prisma.Decimal>>;

/** A cached close with the currency of its own row. */
export interface ListedClose {
  close: Prisma.Decimal;
  currency: string;
}

/** Closes per ticker in their listing currency: ticker -> "YYYY-MM-DD" -> close. */
export type ListedPriceMap = Map<string, Map<string, ListedClose>>;

/**
 * Closes in the depot currency at the rate of their day. A close without a rate is
 * dropped rather than added unconverted, so the last converted close carries forward.
 */
export function convertPrices(
  prices: ListedPriceMap,
  rateOn: (currency: string, day: string) => number | null,
): PriceMap {
  return new Map(
    [...prices].map(([ticker, closes]) => {
      const converted = new Map<string, Prisma.Decimal>();
      for (const [day, { close, currency }] of closes) {
        const rate = rateOn(currency, day);
        if (rate != null) converted.set(day, close.times(rate));
      }
      return [ticker, converted];
    }),
  );
}

/** Date of the first BUY or SELL per ticker. */
export function firstTradeByTicker(transactions: TimelineTransaction[]): Map<string, Date> {
  const first = new Map<string, Date>();
  for (const { type, ticker, date } of transactions) {
    if ((type !== "BUY" && type !== "SELL") || ticker == null) continue;
    const known = first.get(ticker);
    if (!known || date < known) first.set(ticker, date);
  }
  return first;
}

/** Latest close per ticker dated before the given day, as the starting value. */
function closesBefore(prices: PriceMap, dateStr: string): Map<string, Prisma.Decimal> {
  const result = new Map<string, Prisma.Decimal>();
  for (const [ticker, closes] of prices) {
    const earlier = [...closes.keys()].filter((d) => d < dateStr).sort();
    const last = earlier.at(-1);
    if (last) result.set(ticker, closes.get(last) as Prisma.Decimal);
  }
  return result;
}

/**
 * Replays the transactions day by day against the closes and returns one point per day.
 * A missing close (weekend, holiday of one exchange) carries the last known one forward;
 * a ticker without any close so far is valued at its last trade price in the depot currency.
 * Holdings follow computeHoldings: an oversell is skipped.
 * O(days × tickers + transactions).
 *
 * @param transactions - All depot transactions, also those before the first day
 */
export function replayTimeline(
  transactions: TimelineTransaction[],
  days: Date[],
  prices: PriceMap,
): ChartPoint[] {
  const sortedTxns = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());
  const fromDeposits = investsFromDeposits(sortedTxns);

  const runningHoldings = new Map<string, Prisma.Decimal>();
  // Last known price per ticker: closes carry over weekends and holidays
  const firstDay = days.length > 0 ? format(days[0], "yyyy-MM-dd") : "";
  const lastPrice = closesBefore(prices, firstDay);
  const hasClose = new Set(lastPrice.keys());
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
        // Until a close is known, the trade price is the best estimate
        if (!hasClose.has(txn.ticker)) {
          lastPrice.set(txn.ticker, txn.price.times(txn.fxRate ?? 1));
        }
        const current = runningHoldings.get(txn.ticker) ?? new Prisma.Decimal(0);
        if (txn.type === "BUY") {
          runningHoldings.set(txn.ticker, current.plus(txn.quantity));
        } else if (txn.type === "SELL") {
          const remaining = current.minus(txn.quantity);
          if (remaining.isZero()) runningHoldings.delete(txn.ticker);
          else if (remaining.isPositive()) runningHoldings.set(txn.ticker, remaining);
        }
      }
      txnIdx++;
    }

    const dateStr = format(day, "yyyy-MM-dd");
    for (const [ticker, closes] of prices) {
      const close = closes.get(dateStr);
      if (close == null) continue;
      lastPrice.set(ticker, close);
      hasClose.add(ticker);
    }

    let marketValue = new Prisma.Decimal(0);
    const atCost: string[] = [];
    for (const [ticker, qty] of runningHoldings) {
      const price = lastPrice.get(ticker);
      if (price) marketValue = marketValue.plus(qty.times(price));
      if (!hasClose.has(ticker)) atCost.push(ticker);
    }

    // Clamped for the stacked chart only; the total uses the real balance
    const clampedCash = Prisma.Decimal.max(flows.cash, 0);
    points.push({
      date: dateStr,
      investedCapital: flows.invested.toNumber(),
      stockHoldings: marketValue.toNumber(),
      cashBalance: clampedCash.toNumber(),
      totalDepotValue: marketValue.plus(flows.cash).toNumber(),
      dividendAccumulated: flows.dividends.toNumber(),
      ...(atCost.length > 0 && { atCost }),
    });
  }

  return points;
}

const dayOf = (date: Date) => format(date, "yyyy-MM-dd");

/**
 * Fingerprint of what a day of the timeline depends on besides prices: the depot currency
 * and every transaction up to that day. A stored day stays valid while it matches, so any
 * write (edit, import, FX reconcile, currency change) invalidates from its date onwards.
 *
 * @returns Lookup by "YYYY-MM-DD"
 */
export function timelineBasis(
  transactions: TimelineTransaction[],
  depotCurrency: string,
): (day: string) => string {
  const rows = transactions
    .map((t) => ({
      day: dayOf(t.date),
      key: [
        t.date.toISOString(),
        t.type,
        t.ticker,
        t.quantity?.toString(),
        t.price.toString(),
        t.fees.toString(),
        t.currency,
        t.fxRate?.toString(),
      ].join("|"),
    }))
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const hash = createHash("sha1").update(depotCurrency);
  const digest = () => hash.copy().digest("base64url").slice(0, 16);
  const before = digest();
  // Change points: the basis from each transaction day on
  const steps: Array<{ day: string; basis: string }> = [];
  for (const [i, { day, key }] of rows.entries()) {
    hash.update(`\n${key}`);
    if (rows[i + 1]?.day !== day) steps.push({ day, basis: digest() });
  }
  return (day) => steps.findLast((step) => step.day <= day)?.basis ?? before;
}

/**
 * The stored days that still hold: a gapless run from the first day of the timeline,
 * each on the current basis. Everything after the first mismatch is recomputed.
 */
export function validSnapshots<T extends { date: string; basis: string }>(
  rows: T[],
  firstDay: string,
  basisOn: (day: string) => string,
): T[] {
  let expected = firstDay;
  let valid = 0;
  for (const row of rows) {
    if (row.date !== expected || row.basis !== basisOn(row.date)) break;
    expected = dayOf(addDays(parseISO(row.date), 1));
    valid++;
  }
  return rows.slice(0, valid);
}
