/**
 * Shared number formatting utilities for the entire app.
 *
 * Rules (from CONTEXT.md decisions):
 * - Locale: en-US (comma = thousands, period = decimal)
 * - Compact threshold: 10,000 — numbers at or above use k/M suffixes
 * - Compact: 1 decimal place (12.5k, 1.2M)
 * - Currency as suffix: 12.5k€, 1,234.56$
 * - Currency always shown when formatCurrency is used
 *
 * Used by: Every component that displays financial numbers.
 * Replaces: Per-component formatCurrency/formatPercent, raw toFixed() calls, formatKpi.
 */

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

/**
 * Format a number for display with en-US locale.
 *
 * - Below 10k: full precision with thousand separators (1,234.56)
 * - 10k–999k: compact k notation with 1 decimal (12.5k)
 * - 1M+: compact M notation with 1 decimal (1.2M)
 *
 * @param value - The number to format
 * @param decimals - Decimal places for non-compact display (default: 2)
 * @returns Formatted string, or 'N/A' for non-finite values
 */
export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value == null || !isFinite(value)) return "N/A";

  const abs = Math.abs(value);

  if (abs >= MILLION) {
    return (value / MILLION).toFixed(1) + "M";
  }

  if (abs >= COMPACT_THRESHOLD) {
    return (value / 1_000).toFixed(1) + "k";
  }

  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

/**
 * Format a number with currency symbol as suffix.
 *
 * Examples: 12.5k€, 1,234.56$, 1.2M£
 *
 * @param value - The number to format
 * @param currency - ISO 4217 currency code (EUR, USD, GBP, etc.)
 * @param decimals - Decimal places for non-compact display (default: 2)
 * @returns Formatted string with currency suffix, or 'N/A'
 */
export function formatCurrency(
  value: number | null | undefined,
  currency: string,
  decimals = 2,
): string {
  const num = formatNumber(value, decimals);
  if (num === "N/A") return "N/A";
  return num + getCurrencySymbol(currency);
}

/**
 * Format a percentage value with sign prefix.
 *
 * Examples: +12.35%, -5.10%, +0.00%
 *
 * @param value - The percentage value (already multiplied by 100)
 * @param decimals - Decimal places (default: 2)
 * @returns Formatted string with sign and %, or 'N/A'
 */
export function formatPercent(value: number | null | undefined, decimals = 2): string {
  if (value == null || !isFinite(value)) return "N/A";
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toFixed(decimals)}%`;
}

/** Text color for a gain (green), loss (red) or unknown/zero value (muted). */
export function gainLossClass(value: number | null | undefined): string {
  if (value == null || !isFinite(value) || value === 0) return "text-muted-foreground";
  return value > 0 ? "text-green-500" : "text-red-500";
}

/** formatCurrency when the currency is known, else the plain number. */
export function formatAmount(value: number, currency: string | null): string {
  return currency ? formatCurrency(value, currency) : formatNumber(value);
}

/** Change between two prices, e.g. "+1.20$ (+0.85%)"; null without a usable start price. */
export function priceChange(
  from: number | null | undefined,
  to: number | null | undefined,
  currency: string | null,
): { label: string; diff: number } | null {
  if (from == null || to == null || from === 0) return null;
  const diff = to - from;
  const sign = diff >= 0 ? "+" : "";
  return {
    label: `${sign}${formatAmount(diff, currency)} (${formatPercent((diff / from) * 100)})`,
    diff,
  };
}
