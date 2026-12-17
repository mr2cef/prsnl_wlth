import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { conflict, unavailable } from "@/lib/api/errors";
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

type Db = Prisma.TransactionClient;

/**
 * Runs `write` in one database transaction after checking that the depot currency is
 * still `currency`, the one the trade-day rates were loaded for. Rates come from Yahoo
 * before the transaction starts; a currency change in between would otherwise leave
 * rates for the old currency. 409 if it changed.
 */
export function writeAtDepotCurrency<T>(
  depotId: string,
  currency: string,
  write: (tx: Db) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      const depot = await tx.depot.findUnique({
        where: { id: depotId },
        select: { currency: true },
      });
      if (depot?.currency !== currency) {
        throw conflict("The depot currency was changed meanwhile. Please try again.");
      }
      return write(tx);
    },
    { timeout: 30_000 },
  );
}

/** Dates and currencies of a depot's transactions, the inputs of their trade-day rates. */
const readRateInputs = (db: Db, depotId: string) =>
  db.transaction.findMany({
    where: { depotId },
    select: { id: true, currency: true, date: true },
    orderBy: { id: "asc" },
  });

const rateInputsKey = (rows: Awaited<ReturnType<typeof readRateInputs>>) =>
  rows.map((t) => `${t.id}|${t.currency}|${t.date.toISOString()}`).join(",");

/**
 * Loads the trade-day rates of every transaction of a depot for `depotCurrency`, for a
 * change of the depot currency and the backfill script. Returns the write for
 * `writeAtDepotCurrency()`; it fails with 409 if a transaction was added, deleted or
 * changed in date or currency after the rates were loaded.
 */
export async function loadRateRecalculation(depotId: string, depotCurrency: string) {
  const snapshot = await readRateInputs(prisma, depotId);
  const rates = await tradeDayFxRates(depotCurrency, snapshot);
  return async (tx: Db): Promise<number> => {
    if (rateInputsKey(await readRateInputs(tx, depotId)) !== rateInputsKey(snapshot)) {
      throw conflict("Transactions were changed meanwhile. Please try again.");
    }
    for (const [i, t] of snapshot.entries()) {
      await tx.transaction.update({ where: { id: t.id }, data: { fxRate: rates[i] } });
    }
    return snapshot.length;
  };
}

/** Transactions and watchlist entries reference Stock by ticker, so the row must exist first. */
export async function ensureStocks(tickers: Iterable<string>): Promise<void> {
  await Promise.all(
    [...new Set(tickers)].map((t) =>
      prisma.stock.upsert({ where: { ticker: t }, create: { ticker: t }, update: {} }),
    ),
  );
}
