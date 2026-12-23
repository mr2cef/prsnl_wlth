/**
 * Number formatting for the whole app (en-US: comma for thousands, period for decimals).
 *
 * - Full precision by default. Compact form (12.5k) only where space is tight and
 *   exactness does not matter: depot cards, chart axes, fundamentals like market cap.
 * - Currency as a symbol after the amount, separated by a no-break space: 1,234.56 €.
 * - Missing or non-finite values read "N/A".
 */

import { format, parseISO } from "date-fns";

const COMPACT_THRESHOLD = 10_000;
const MILLION = 1_000_000;

// Cache currency symbols to avoid repeated Intl instantiation
const currencySymbolCache = new Map<string, string>();

function getCurrencySymbol(code: string): string {
  const cached = currencySymbolCache.get(code);
  if (cached) return cached;

  try {
    const parts = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
    }).formatToParts(0);
    const symbol = parts.find((p) => p.type === "currency")?.value ?? code;
    currencySymbolCache.set(code, symbol);
    return symbol;
  } catch {
    return code;
  }
}

function isMissing(value: number | null | undefined): value is null | undefined {
  return value == null || !isFinite(value);
}

/** 1,234.56; "N/A" when missing. Up to `maxDecimals` digits where the value has them. */
export function formatNumber(
  value: number | null | undefined,
  decimals = 2,
  maxDecimals = decimals,
): string {
  if (isMissing(value)) return "N/A";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: maxDecimals,
    // -0.001 reads "0.00", not "-0.00"
    signDisplay: "negative",
  }).format(value);
}

const COMPACT_UNITS = [
  { min: 1e12, suffix: "T" },
  { min: 1e9, suffix: "B" },
  { min: MILLION, suffix: "M" },
  { min: COMPACT_THRESHOLD, divisor: 1_000, suffix: "k" },
];

/** Like formatNumber below 10,000; above it 12.5k, 1.2M, 478.8B or 5.0T. */
export function formatCompact(value: number | null | undefined, decimals = 2): string {
  if (isMissing(value)) return "N/A";
  let i = COMPACT_UNITS.findIndex((u) => Math.abs(value) >= u.min);
  if (i < 0) return formatNumber(value, decimals);
  const scaled = (u: (typeof COMPACT_UNITS)[number]) => (value / (u.divisor ?? u.min)).toFixed(1);
  // 999,960,000 rounds to "1000.0M"; show "1.0B" instead
  if (i > 0 && Math.abs(Number(scaled(COMPACT_UNITS[i]))) >= 1000) i -= 1;
  return scaled(COMPACT_UNITS[i]) + COMPACT_UNITS[i].suffix;
}

/** "+" before a formatted gain; nothing when it rounds to zero. */
function withSign(formatted: string, value: number, signed: boolean): string {
  return signed && value > 0 && /[1-9]/.test(formatted) ? `+${formatted}` : formatted;
}

interface CurrencyOptions {
  /** 12.5k € instead of 12,487.30 €. */
  compact?: boolean;
  /** Keep up to 8 decimals instead of rounding to 2: prices as entered, e.g. 0.0042. */
  precise?: boolean;
  /** "+" before gains, for P&L. */
  signed?: boolean;
}

/** 1,234.56 € or, with options, +12.5k €; "N/A" when missing. */
export function formatCurrency(
  value: number | null | undefined,
  currency: string,
  options: CurrencyOptions = {},
): string {
  if (isMissing(value)) return "N/A";
  return `${formatPlain(value, options)}\u00a0${getCurrencySymbol(currency)}`;
}

function formatPlain(value: number, { compact, precise, signed = false }: CurrencyOptions): string {
  const num = compact ? formatCompact(value) : formatNumber(value, 2, precise ? 8 : 2);
  return withSign(num, value, signed);
}

/** A percentage (already ×100) with sign: +12.35%, -5.10%, 0.00%; "N/A" when missing. */
export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (isMissing(value)) return "N/A";
  // Round first so -0.001 reads "0.00%", not "-0.00%"
  const rounded = Number(value.toFixed(decimals)) + 0;
  return `${withSign(rounded.toFixed(decimals), rounded, true)}%`;
}

/** One date format everywhere: "04 Dec 2026". Accepts Date or ISO string. */
export function formatDate(date: Date | string): string {
  // parseISO reads "2026-03-01" as local midnight; new Date() would read UTC and show
  // the previous day west of Greenwich.
  return format(typeof date === "string" ? parseISO(date) : date, "dd MMM yyyy");
}

/** Date and time in a fixed zone, the same on server and client: "04 Dec 2026, 03:00". */
export function formatDateTime(date: Date | string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return parts.format(new Date(date));
}

/** File size: "840 KB", "12.4 MB". */
export function formatBytes(bytes: number): string {
  const mb = bytes / 1_000_000;
  return mb < 1 ? `${Math.ceil(bytes / 1000)} KB` : `${mb.toFixed(1)} MB`;
}

/**
 * Marks a sum with holdings that have no current price or FX rate: left out
 * ("excl. AAPL, MSFT +2") or estimated at cost ("AAPL at cost"). Undefined without any.
 */
export function formatUnvalued(tickers: string[], how: "excluded" | "at cost"): string | undefined {
  if (tickers.length === 0) return undefined;
  const rest = tickers.length > 2 ? ` +${tickers.length - 2}` : "";
  const names = `${tickers.slice(0, 2).join(", ")}${rest}`;
  return how === "excluded" ? `excl. ${names}` : `${names} at cost`;
}

/**
 * A quantity without trailing zeros and float noise: "12.500000" → "12.5",
 * 0.1 + 0.2 → "0.3", 12500 → "12,500". Up to 8 decimals (fractional shares, crypto).
 */
export function formatQuantity(value: string | number): string {
  return formatNumber(Number(value), 0, 8);
}

/** Text color for a gain, loss or unknown/zero value (muted). */
export function gainLossClass(value: number | null | undefined): string {
  if (value == null || !isFinite(value) || value === 0) return "text-muted-foreground";
  return value > 0 ? "text-gain" : "text-loss";
}

/** formatCurrency when the currency is known, else the plain number. */
export function formatAmount(
  value: number | null | undefined,
  currency: string | null,
  options: CurrencyOptions = {},
): string {
  if (currency) return formatCurrency(value, currency, options);
  if (isMissing(value)) return "N/A";
  return formatPlain(value, options);
}

/** Change between two prices, e.g. "+1.20$ (+0.85%)"; null without a usable start price. */
export function priceChange(
  from: number | null | undefined,
  to: number | null | undefined,
  currency: string | null,
): { label: string; diff: number } | null {
  if (from == null || to == null || from === 0) return null;
  const diff = to - from;
  return {
    label: `${formatAmount(diff, currency, { signed: true })} (${formatPercent((diff / from) * 100)})`,
    diff,
  };
}
