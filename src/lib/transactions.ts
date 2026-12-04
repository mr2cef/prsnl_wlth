import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const TRANSACTION_TYPES = ["BUY", "SELL", "CASH_IN", "CASH_OUT", "DIVIDEND"] as const;

const ticker = z
  .string()
  .min(1)
  .max(20)
  .transform((s) => s.toUpperCase().trim());

const currency = z
  .string()
  .length(3)
  .transform((s) => s.toUpperCase());

/** A new transaction as sent by the client (single entry, bulk entry, CSV import). */
export const TransactionInputSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    ticker: ticker.optional(),
    date: z.iso.date(),
    quantity: z.coerce.number().positive().optional(),
    // Price per share for BUY/SELL, cash amount for CASH_IN/CASH_OUT/DIVIDEND
    price: z.coerce.number().positive(),
    fees: z.coerce.number().min(0).default(0),
    currency,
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
    currency,
    notes: z.string().max(500).nullable(),
  })
  .partial()
  .strict();

/** Dates are calendar days, stored as UTC midnight. */
export function toUtcDate(isoDate: string): Date {
  return new Date(isoDate + "T00:00:00.000Z");
}

export function toTransactionCreateData(
  depotId: string,
  input: TransactionInput,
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
    // TODO(#1): store the historical FX rate instead of 1
    fxRate: new Prisma.Decimal(1),
    notes: input.notes ?? null,
  };
}

export function toTransactionUpdateData(
  input: z.output<typeof TransactionUpdateSchema>,
): Prisma.TransactionUpdateInput {
  return {
    ...(input.date !== undefined && { date: toUtcDate(input.date) }),
    ...(input.quantity !== undefined && { quantity: new Prisma.Decimal(input.quantity) }),
    ...(input.price !== undefined && { price: new Prisma.Decimal(input.price) }),
    ...(input.fees !== undefined && { fees: new Prisma.Decimal(input.fees) }),
    ...(input.currency !== undefined && { currency: input.currency }),
    ...(input.notes !== undefined && { notes: input.notes }),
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
