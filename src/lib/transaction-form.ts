/**
 * The transaction form used by the single-entry dialog, the bulk form and the CSV
 * import: string fields as typed by the user, validated per type, and mapped to the
 * API payload. Client-safe: no server imports.
 */
import { z } from "zod";

import type { TransactionInputSchema, TransactionUpdateSchema } from "@/lib/transactions";

export type TransactionPayload = z.input<typeof TransactionInputSchema>;
export type TransactionUpdatePayload = z.input<typeof TransactionUpdateSchema>;

const TYPES = ["BUY", "SELL", "CASH_IN", "CASH_OUT", "DIVIDEND"] as const;
export type TransactionType = (typeof TYPES)[number];

export const isTransactionType = (value: string): value is TransactionType =>
  (TYPES as readonly string[]).includes(value);

const isTrade = (type: TransactionType) => type === "BUY" || type === "SELL";

/** Removes thousand separators so "1,234.5" parses. */
export const stripFormatting = (value: string) => value.replace(/,/g, "");

const toNumber = (value: string | undefined) => parseFloat(stripFormatting(value || "0"));

const positiveOrEmpty = (message = "Must be positive") =>
  z
    .string()
    .optional()
    .refine((v) => !v || toNumber(v) > 0, message);

// No .default() on fields: with @hookform/resolvers it makes input and output types
// differ. Defaults come from emptyTransactionForm().
export const TransactionFormSchema = z
  .object({
    type: z.enum(TYPES),
    ticker: z.string().max(20).optional(),
    date: z.string().min(1, "Required"),
    quantity: positiveOrEmpty(),
    // Price per share for trades
    price: positiveOrEmpty(),
    // Cash amount for deposits, withdrawals and dividends
    amount: positiveOrEmpty(),
    fees: z.string().refine((v) => v === "" || toNumber(v) >= 0, "Must be >= 0"),
    currency: z.string().length(3, "Must be 3 letters"),
    notes: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const require = (field: "ticker" | "quantity" | "price" | "amount") => {
      if (!data[field]?.trim())
        ctx.addIssue({ code: "custom", path: [field], message: "Required" });
    };
    if (isTrade(data.type)) {
      require("ticker");
      require("quantity");
      require("price");
    } else {
      if (data.type === "DIVIDEND") require("ticker");
      require("amount");
    }
  });

export type TransactionFormValues = z.infer<typeof TransactionFormSchema>;

export function emptyTransactionForm(
  overrides: Partial<TransactionFormValues> = {},
): TransactionFormValues {
  return {
    type: "BUY",
    ticker: "",
    date: new Date().toISOString().slice(0, 10),
    quantity: "",
    price: "",
    amount: "",
    fees: "0",
    currency: "EUR",
    notes: "",
    ...overrides,
  };
}

/** Fields the API expects for this type; ticker, quantity and fees only where they apply. */
export function toTransactionPayload(values: TransactionFormValues): TransactionPayload {
  const trade = isTrade(values.type);
  return {
    type: values.type,
    date: values.date,
    currency: values.currency.toUpperCase(),
    notes: values.notes || undefined,
    ...(values.type !== "CASH_IN" && values.type !== "CASH_OUT" && { ticker: values.ticker }),
    ...(trade && { quantity: toNumber(values.quantity), fees: toNumber(values.fees) }),
    price: toNumber(trade ? values.price : values.amount),
  };
}

/** Type and ticker of a saved transaction cannot change. */
export function toTransactionUpdatePayload(
  values: TransactionFormValues,
): TransactionUpdatePayload {
  const { type: _type, ticker: _ticker, ...rest } = toTransactionPayload(values);
  return { ...rest, notes: rest.notes ?? null };
}
