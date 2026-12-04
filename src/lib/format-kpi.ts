import { formatNumber } from "@/lib/format";

/**
 * Format a KPI value for display.
 * - Returns 'N/A' when value is null, undefined, or not a finite number.
 * - Delegates to formatNumber for consistent formatting (thousand separators, compact notation).
 *
 * Used by: HoldingsTable, Watchlist (Phase 5), DCF page (Phase 6).
 * Never returns '0' for missing data — always 'N/A'.
 */
export function formatKpi(value: string | null | undefined, decimals = 2): string {
  if (value == null) return "N/A";
  const num = parseFloat(value);
  if (!isFinite(num)) return "N/A";
  return formatNumber(num, decimals);
}

/** A dividend yield stored as a fraction ("0.0231") shown as a percentage ("2.31%"). */
export function formatYield(fraction: string | null | undefined): string {
  const num = fraction == null ? NaN : parseFloat(fraction);
  return isFinite(num) ? `${formatNumber(num * 100)}%` : "N/A";
}
