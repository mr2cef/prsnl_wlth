import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { unavailable } from "@/lib/api/errors";
import { CurrencySchema, TickerSchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";
import { isoDay, loadTradeDayRates } from "@/lib/stock/fx-history";
import { TRANSACTION_TYPES } from "@/lib/transaction-form";

/** A new transaction as sent by the client (single entry, bulk entry, CSV import). */
export const TransactionInputSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    ticker: TickerSchema.optional(),
    date: z.iso.date(),
    quantity: z.coerce.number().positive().optional(),
    // Price per share for BUY/SELL, cash amount for CASH_IN/CASH_OUT/DIVIDEND
    price: z.coerce.number().positive(),
    fees: z.coerce.number().min(0).default(0),
    currency: CurrencySchema,
    notes: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const needsTicker = data.type === "BUY" || data.type === "SELL" || data.type === "DIVIDEND";
    if (needsTicker && !data.ticker) {
      ctx.addIssue({ code: "custom", path: ["ticker"], message: `Required for ${data.type}` });
    }
    if ((data.type === "BUY" || data.type === "SELL") && data.quantity == null) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: `Required for ${data.type}` });
    }
  });

export type TransactionInput = z.output<typeof TransactionInputSchema>;

/** Editable fields of an existing transaction. Type and ticker are fixed. */
export const TransactionUpdateSchema = z
  .object({
    date: z.iso.date(),
    quantity: z.coerce.number().positive(),
    price: z.coerce.number().positive(),
    fees: z.coerce.number().min(0),
    currency: CurrencySchema,
    notes: z.string().max(500).nullable(),
  })
  .partial()
  .strict();

/** Dates are calendar days, stored as UTC midnight. */
export function toUtcDate(isoDate: string): Date {
  return new Date(isoDate + "T00:00:00.000Z");
}

/**
 * The rate transaction currency → depot currency on each trade date. Throws 503 if one
 * is unknown: a transaction is never stored at a made-up rate.
 */
export async function tradeDayFxRates(
  depotCurrency: string,
  items: Array<{ currency: string; date: Date }>,
): Promise<Prisma.Decimal[]> {
  const rateOn = await loadTradeDayRates(depotCurrency, items);
  return items.map(({ currency, date }) => {
    const rate = rateOn(currency, date);
    if (rate == null) {
      throw unavailable(
        `No ${currency}→${depotCurrency} exchange rate for ${isoDay(date)}. Try again later.`,
      );
    }
    return new Prisma.Decimal(rate);
  });
}

/** Create data for new transactions, each with its trade-day FX rate. */
export async function toTransactionsCreateData(
  depot: { id: string; currency: string },
  inputs: TransactionInput[],
): Promise<Prisma.TransactionUncheckedCreateInput[]> {
  const rates = await tradeDayFxRates(
    depot.currency,
    inputs.map((i) => ({ currency: i.currency, date: toUtcDate(i.date) })),
  );
  return inputs.map((input, i) => toTransactionCreateData(depot.id, input, rates[i]));
}

export function toTransactionCreateData(
  depotId: string,
  input: TransactionInput,
  fxRate: Prisma.Decimal,
): Prisma.TransactionUncheckedCreateInput {
  return {
    depotId,
    ticker: input.ticker ?? null,
    type: input.type,
    date: toUtcDate(input.date),
    quantity: input.quantity != null ? new Prisma.Decimal(input.quantity) : null,
    price: new Prisma.Decimal(input.price),
    fees: new Prisma.Decimal(input.fees),
    currency: input.currency,
    fxRate,
    notes: input.notes ?? null,
  };
}

/** Update data; `fxRate` is the trade-day rate for the resulting date and currency. */
export function toTransactionUpdateData(
  input: z.output<typeof TransactionUpdateSchema>,
  fxRate?: Prisma.Decimal,
): Prisma.TransactionUpdateInput {
  return {
    ...(fxRate !== undefined && { fxRate }),
    ...(input.date !== undefined && { date: toUtcDate(input.date) }),
    ...(input.quantity !== undefined && { quantity: new Prisma.Decimal(input.quantity) }),
    ...(input.price !== undefined && { price: new Prisma.Decimal(input.price) }),
    ...(input.fees !== undefined && { fees: new Prisma.Decimal(input.fees) }),
    ...(input.currency !== undefined && { currency: input.currency }),
    ...(input.notes !== undefined && { notes: input.notes }),
  };
}

/** Date and currency of a transaction: the inputs of its trade-day rate. */
interface RateInput {
  id: string;
  currency: string;
  date: Date;
}

const readRateInputs = (depotId: string, ids?: string[]): Promise<RateInput[]> =>
  prisma.transaction.findMany({
    where: { depotId, ...(ids && { id: { in: ids } }) },
    select: { id: true, currency: true, date: true },
  });

/** Transactions in `after` that are new or have another date or currency than in `before`. */
export function changedRateInputs(before: RateInput[], after: RateInput[]): RateInput[] {
  const key = (t: RateInput) => `${t.id}|${t.currency}|${t.date.toISOString()}`;
  const known = new Set(before.map(key));
  return after.filter((t) => !known.has(key(t)));
}

/**
 * Stores the trade-day rates for `depotCurrency` on the given transactions, in one batch
 * with `extra` writes. Each update only applies if date and currency are still the ones
 * the rate was loaded for; a concurrent edit sets its own rate.
 */
async function storeFxRates(
  rows: RateInput[],
  depotCurrency: string,
  extra: Prisma.PrismaPromise<unknown>[] = [],
): Promise<void> {
  const rates = await tradeDayFxRates(depotCurrency, rows);
  await prisma.$transaction([
    ...extra,
    ...rows.map((t, i) =>
      prisma.transaction.updateMany({
        where: { id: t.id, currency: t.currency, date: t.date },
        data: { fxRate: rates[i] },
      }),
    ),
  ]);
}

/**
 * Second pass after a commit: re-rates `rows` for `depotCurrency`. Never throws, since the
 * write it follows is already saved and must not be reported as failed (a retry would
 * duplicate it). If Yahoo has no rate, the rows keep the old one until the backfill
 * script runs.
 */
async function reRate(depotId: string, rows: RateInput[], depotCurrency: string): Promise<void> {
  try {
    await storeFxRates(rows, depotCurrency);
  } catch (err) {
    console.error(
      `[fx] could not re-rate ${rows.length} transactions of depot ${depotId} for ${depotCurrency}; run scripts/backfill-fx-rates.ts:`,
      err,
    );
  }
}

/**
 * Rates come from Yahoo before a write, so the depot currency can change in between.
 * Called after writing `ids` with rates for `ratesCurrency`: if the depot currency is
 * now another one, those transactions get rates for it. Never throws (see reRate).
 */
export async function reconcileFxRates(
  depotId: string,
  ratesCurrency: string,
  ids: string[],
): Promise<void> {
  const depot = await prisma.depot.findUnique({
    where: { id: depotId },
    select: { currency: true },
  });
  if (depot && depot.currency !== ratesCurrency) {
    await reRate(depotId, await readRateInputs(depotId, ids), depot.currency);
  }
}

/**
 * Sets the depot currency together with the trade-day rates of all its transactions
 * (`update` is the depot update). Transactions added or changed while the rates were
 * loading get theirs afterwards; ones written after that reconcile themselves.
 */
export async function setDepotCurrency(
  depotId: string,
  currency: string,
  update: Prisma.PrismaPromise<unknown>,
): Promise<void> {
  const before = await readRateInputs(depotId);
  await storeFxRates(before, currency, [update]);
  const changed = changedRateInputs(before, await readRateInputs(depotId));
  if (changed.length > 0) await reRate(depotId, changed, currency);
}

/** Sets the trade-day rate of every transaction of a depot, for the backfill script. */
export async function backfillFxRates(depot: { id: string; currency: string }): Promise<number> {
  const rows = await readRateInputs(depot.id);
  await storeFxRates(rows, depot.currency);
  return rows.length;
}

/** Transactions and watchlist entries reference Stock by ticker, so the row must exist first. */
export async function ensureStocks(tickers: Iterable<string>): Promise<void> {
  await Promise.all(
    [...new Set(tickers)].map((t) =>
      prisma.stock.upsert({ where: { ticker: t }, create: { ticker: t }, update: {} }),
    ),
  );
}
