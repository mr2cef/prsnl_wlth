/**
 * The transaction form used by the single-entry dialog, the bulk form and the CSV
 * import: string fields as typed by the user, validated per type, and mapped to the
 * API payload. Client-safe: no server imports.
 */
import { z } from "zod";

import type { TransactionInputSchema, TransactionUpdateSchema } from "@/lib/transactions";

export type TransactionPayload = z.input<typeof TransactionInputSchema>;
export type TransactionUpdatePayload = z.input<typeof TransactionUpdateSchema>;

export const TRANSACTION_TYPES = ["BUY", "SELL", "CASH_IN", "CASH_OUT", "DIVIDEND"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const isTransactionType = (value: string): value is TransactionType =>
  (TRANSACTION_TYPES as readonly string[]).includes(value);

export const isTrade = (type: TransactionType) => type === "BUY" || type === "SELL";
const isCash = (type: TransactionType) => type === "CASH_IN" || type === "CASH_OUT";

/** "CASH_IN" → "CASH IN" */
export const transactionTypeLabel = (type: TransactionType) => type.replace("_", " ");

export type TransactionField = "ticker" | "quantity" | "price" | "amount" | "fees";

/**
 * Inputs that apply to a type. Trades have quantity and price, everything else one amount;
 * cash movements have no ticker and no fees. The forms hide the others and they are
 * neither validated nor sent.
 */
export function transactionFields(type: TransactionType): Record<TransactionField, boolean> {
  const trade = isTrade(type);
  const cash = isCash(type);
  return { ticker: !cash, quantity: trade, price: trade, amount: !trade, fees: !cash };
}

/** Removes thousand separators, as the bulk form's inputs display them. */
export const stripFormatting = (value: string) => value.replace(/,/g, "");

/** Adds thousand separators to a typed number ("1234.5" → "1,234.5"); other text stays. */
export function withThousandSeparators(value: string): string {
  const trimmed = value.trim();
  // Anything parseAmount would reject ("12,50") stays as typed, so validation sees it
  if (!NUMBER.test(trimmed)) return value;
  const parts = /^(-?)(\d+)(\.\d+)?$/.exec(stripFormatting(trimmed));
  if (!parts) return value; // ".5", "1e-7": nothing to group
  const [, sign, int, fraction] = parts;
  return `${sign}${new Intl.NumberFormat("en-US").format(BigInt(int))}${fraction ?? ""}`;
}

// "1234.5", ".5", "1e-7" (Decimal.toString of tiny amounts) or "1,234.5".
// A decimal comma ("12,50") is rejected rather than misread.
const NUMBER = /^-?(\d{1,3}(,\d{3})+(\.\d+)?|\d*\.?\d+(e[-+]?\d+)?)$/i;

/** Parses a typed or imported number; NaN if it is not one or overflows ("1e400"). */
export function parseAmount(value: string | undefined): number {
  const trimmed = value?.trim() ?? "";
  const n = NUMBER.test(trimmed) ? parseFloat(stripFormatting(trimmed)) : NaN;
  return isFinite(n) ? n : NaN;
}

const toNumber = (value: string | undefined) => (value?.trim() ? parseAmount(value) : 0);

// No .default() on fields: with @hookform/resolvers it makes input and output types
// differ. Defaults come from emptyTransactionForm(). Fields that do not apply to the
// type are not validated, since the forms hide them.
export const TransactionFormSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES),
    ticker: z.string().max(20).optional(),
    date: z.string().min(1, "Required"),
    quantity: z.string().optional(),
    // Price per share for trades
    price: z.string().optional(),
    // Cash amount for deposits, withdrawals and dividends
    amount: z.string().optional(),
    fees: z.string(),
    currency: z.string().length(3, "Enter a 3-letter currency"),
    notes: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const positive = (field: "quantity" | "price" | "amount") => {
      if (!data[field]?.trim()) issue(field, "Required");
      else if (!(parseAmount(data[field]) > 0)) issue(field, "Must be positive");
    };
    const fields = transactionFields(data.type);
    if (fields.ticker && !data.ticker?.trim()) issue("ticker", "Required");
    for (const field of ["quantity", "price", "amount"] as const) {
      if (fields[field]) positive(field);
    }
    if (fields.fees && !(toNumber(data.fees) >= 0)) issue("fees", "Must be >= 0");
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

/** The fields of transactionFields() in the shape the API expects. */
export function toTransactionPayload(values: TransactionFormValues): TransactionPayload {
  const fields = transactionFields(values.type);
  return {
    type: values.type,
    date: values.date,
    currency: values.currency.toUpperCase(),
    notes: values.notes || undefined,
    ...(fields.ticker && { ticker: values.ticker }),
    ...(fields.fees && { fees: toNumber(values.fees) }),
    ...(fields.quantity && { quantity: toNumber(values.quantity) }),
    price: toNumber(fields.price ? values.price : values.amount),
  };
}

/** Type and ticker of a saved transaction cannot change. */
export function toTransactionUpdatePayload(
  values: TransactionFormValues,
): TransactionUpdatePayload {
  const { type: _type, ticker: _ticker, ...rest } = toTransactionPayload(values);
  return { ...rest, notes: rest.notes ?? null };
}

/** The bulk entry: several transactions in one submit. */
export const BulkTransactionFormSchema = z.object({
  rows: z.array(TransactionFormSchema).min(1, "Add at least one row"),
});
export type BulkTransactionFormValues = z.infer<typeof BulkTransactionFormSchema>;
