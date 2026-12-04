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
