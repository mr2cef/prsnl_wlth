import { createHash } from "node:crypto";

import { format } from "date-fns";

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

/**
 * Tickers that matter from `start` on, with their first trade: all traded ones except
 * those sold out for good before `start`. Their closes after the sale are not needed,
 * and their coverage must not trigger downloads. An oversell is skipped as in replayTimeline.
 */
export function tickersFrom(transactions: TimelineTransaction[], start: Date): Map<string, Date> {
  const held = new Map<string, Prisma.Decimal>();
  const lastTrade = new Map<string, Date>();
  const sorted = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());
  for (const { type, ticker, quantity, date } of sorted) {
    if ((type !== "BUY" && type !== "SELL") || ticker == null || quantity == null) continue;
    const current = held.get(ticker) ?? new Prisma.Decimal(0);
    const next = type === "BUY" ? current.plus(quantity) : current.minus(quantity);
    if (!next.isNegative()) held.set(ticker, next);
    lastTrade.set(ticker, date);
  }
  const first = firstTradeByTicker(transactions);
  for (const [ticker, qty] of held) {
    const last = lastTrade.get(ticker);
    if (qty.isZero() && last && last < start) first.delete(ticker);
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

/** The basis of the timeline from `day` on, until the next step. */
export interface BasisStep {
  day: string;
  basis: string;
}

/**
 * Fingerprint of what each day of the timeline depends on besides prices: the depot
 * currency and every transaction up to that day, as steps on the transaction days. The
 * first step (day "") holds what applies to all days: currency and deposit rule. Any write (edit, import, FX reconcile,
 * currency change) changes the steps from its date onwards.
 */
export function timelineBasis(
  transactions: TimelineTransaction[],
  depotCurrency: string,
): BasisStep[] {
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
  // Whether deposits count as invested depends on all transactions, not those up to a day
  const hash = createHash("sha1").update(`${depotCurrency}|${investsFromDeposits(transactions)}`);
  const digest = () => hash.copy().digest("base64url").slice(0, 16);
  const steps: BasisStep[] = [{ day: "", basis: digest() }];
  for (const [i, { day, key }] of rows.entries()) {
    hash.update(`\n${key}`);
    if (rows[i + 1]?.day !== day) steps.push({ day, basis: digest() });
  }
  return steps;
}

/**
 * First day whose basis differs between two step lists: days before it were computed
 * on the same transactions. "" if everything changed, null if nothing did.
 */
export function firstChangedDay(stored: BasisStep[], current: BasisStep[]): string | null {
  const length = Math.max(stored.length, current.length);
  for (let i = 0; i < length; i++) {
    const a = stored[i];
    const b = current[i];
    if (a?.day === b?.day && a?.basis === b?.basis) continue;
    if (!a || !b) return (a ?? b).day;
    return a.day < b.day ? a.day : b.day;
  }
  return null;
}

/** Up to this many days a timeline keeps every day: a 1Y range stays daily. */
const MAX_DAILY_POINTS = 400;

/**
 * Fewer points for a long range: one per ISO week, its last day. The first and last day
 * and every day with a transaction stay, so steps in invested capital show where they happen.
 */
export function thinTimeline(
  points: ChartPoint[],
  transactions: Pick<TimelineTransaction, "date">[],
): ChartPoint[] {
  if (points.length <= MAX_DAILY_POINTS) return points;
  const tradeDays = new Set(transactions.map((t) => dayOf(t.date)));
  // Monday-based week number since 1970-01-01, a Thursday; date-fns per point took 40 ms
  const week = (day: string) => Math.floor((Date.parse(day) / 86_400_000 + 3) / 7);
  return points.filter(
    (p, i) =>
      i === 0 ||
      i === points.length - 1 ||
      tradeDays.has(p.date) ||
      week(p.date) !== week(points[i + 1].date),
  );
}
