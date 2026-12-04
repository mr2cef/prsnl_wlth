import { formatCompact, formatNumber } from "@/lib/format";

/**
 * Format a KPI value for display.
 * - Returns 'N/A' when value is null, undefined, or not a finite number.
 * - Compact above 10,000: ratios that large are outliers, not values to read exactly.
 */
export function formatKpi(value: string | null | undefined, decimals = 2): string {
  if (value == null) return "N/A";
  const num = parseFloat(value);
  if (!isFinite(num)) return "N/A";
  return formatCompact(num, decimals);
}

/** A dividend yield stored as a fraction ("0.0231") shown as a percentage ("2.31%"). */
export function formatYield(fraction: string | number | null | undefined): string {
  const num = fraction == null ? NaN : Number(fraction);
  return isFinite(num) ? `${formatNumber(num * 100)}%` : "N/A";
}
