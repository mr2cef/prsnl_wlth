/**
 * CSV import and export of transactions. Import: map rows onto the transaction form,
 * validate them with the same schema as the forms, and flag rows that already exist in the
 * depot. Export writes the same columns, so an export imports again. Client-safe.
 */
import {
  emptyTransactionForm,
  isTransactionType,
  isTrade,
  toTransactionPayload,
  TRANSACTION_TYPES,
  TransactionFormSchema,
  type TransactionPayload,
} from "@/lib/transaction-form";

export const CSV_COLUMNS = [
  "date",
  "ticker",
  "type",
  "quantity",
  "price",
  "fees",
  "currency",
  "notes",
] as const;

export type CsvRow = Record<(typeof CSV_COLUMNS)[number], string>;

/** A transaction already in the depot, as the API lists it (Decimals as strings). */
export interface ExistingTransaction {
  date: string;
  type: string;
  ticker: string | null;
  price: string;
  quantity: string | null;
}

export interface CsvPreviewRow {
  raw: CsvRow;
  errors: string[];
  /** Set for valid rows only. */
  payload: TransactionPayload | null;
  isDuplicate: boolean;
}

/** Picks the known columns from a parsed record (headers already lowercased). */
/**
 * Spreadsheet apps run a field starting with one of these as a formula, so the export
 * prefixes it with `'` and the import removes that again.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function toCsvRow(record: Record<string, string | undefined>): CsvRow {
  const field = (value = "") => {
    const trimmed = value.trim();
    return trimmed.startsWith("'") && FORMULA_START.test(trimmed.slice(1))
      ? trimmed.slice(1)
      : trimmed;
  };
  const row = Object.fromEntries(CSV_COLUMNS.map((c) => [c, field(record[c])])) as CsvRow;
  return { ...row, fees: row.fees || "0" };
}

/** Validation messages for a row, empty if it can be imported. */
function validate(row: CsvRow): { errors: string[]; payload: TransactionPayload | null } {
  const type = row.type.toUpperCase();
  if (!isTransactionType(type)) {
    return {
      errors: [`Invalid type: "${row.type}" (must be one of: ${TRANSACTION_TYPES.join(", ")})`],
      payload: null,
    };
  }
  const errors = /^\d{4}-\d{2}-\d{2}$/.test(row.date) ? [] : ["Invalid date (expected YYYY-MM-DD)"];

  const form = emptyTransactionForm({
    type,
    ticker: row.ticker.toUpperCase(),
    date: row.date,
    quantity: row.quantity,
    // The CSV has one price column: per share for trades, the amount otherwise
    ...(isTrade(type) ? { price: row.price } : { amount: row.price }),
    fees: row.fees,
    currency: row.currency,
    notes: row.notes,
  });
  const parsed = TransactionFormSchema.safeParse(form);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "date" && errors.length) continue; // already reported above
      const column = issue.path[0] === "amount" ? "price" : String(issue.path[0]);
      errors.push(`${column}: ${issue.message}`);
    }
  }
  return { errors, payload: errors.length ? null : toTransactionPayload(form) };
}

const close = (a: number, b: number, tolerance: number) => Math.abs(a - b) < tolerance;

/** Same date, type, ticker, price and quantity as a transaction already in the depot. */
export function isDuplicate(payload: TransactionPayload, existing: ExistingTransaction[]): boolean {
  const ticker = payload.ticker?.toUpperCase() ?? null;
  // The input type allows coercible values; the payloads built here are numbers
  const price = Number(payload.price);
  const quantity = payload.quantity == null ? null : Number(payload.quantity);
  return existing.some((t) => {
    const tQuantity = t.quantity == null ? null : Number(t.quantity);
    return (
      t.date.slice(0, 10) === payload.date &&
      t.type === payload.type &&
      (t.ticker?.toUpperCase() ?? null) === ticker &&
      close(Number(t.price), price, 0.0001) &&
      (tQuantity === null || quantity === null
        ? tQuantity === quantity
        : close(tQuantity, quantity, 0.000001))
    );
  });
}

/** Validates every row and flags duplicates of existing transactions. */
export function previewCsvRows(
  records: Record<string, string | undefined>[],
  existing: ExistingTransaction[],
): CsvPreviewRow[] {
  return records.map((record) => {
    const raw = toCsvRow(record);
    const { errors, payload } = validate(raw);
    return { raw, errors, payload, isDuplicate: payload != null && isDuplicate(payload, existing) };
  });
}

/** Payloads of the rows that are valid and not duplicates. */
export const importablePayloads = (rows: CsvPreviewRow[]): TransactionPayload[] =>
  rows.flatMap((r) => (r.payload && !r.isDuplicate ? [r.payload] : []));

/** A transaction as the depot page has it, for the export. */
export type CsvExportTransaction = ExistingTransaction & {
  fees: string;
  currency: string;
  notes: string | null;
};

/**
 * The transactions as a CSV file in the import's columns, every field quoted. Imports again
 * as the same transactions; fields lose surrounding whitespace, as every imported field does.
 */
export function transactionsToCsv(transactions: CsvExportTransaction[]): string {
  const quote = (value: string) =>
    `"${(FORMULA_START.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
  const line = (values: string[]) => values.map(quote).join(",");
  const rows = transactions.map((t) =>
    line(
      CSV_COLUMNS.map((column) => (column === "date" ? t.date.split("T")[0] : (t[column] ?? ""))),
    ),
  );
  return [line([...CSV_COLUMNS]), ...rows].join("\n");
}
