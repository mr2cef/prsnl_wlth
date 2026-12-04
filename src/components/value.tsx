import { formatAmount, formatPercent, gainLossClass } from "@/lib/format";
import { cn } from "@/lib/utils";

type Amount = number | string | null | undefined;

/** Accepts the serialized Decimal strings from the server as well as numbers. */
function toNumber(value: Amount): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return isFinite(n) ? n : null;
}

interface ValueProps {
  value: Amount;
  /** Color as gain (green) or loss (red). */
  colored?: boolean;
  className?: string;
}

/** An amount with currency suffix; N/A when missing. `colored` also adds the sign. */
export function Money({
  value,
  currency,
  colored,
  compact,
  signed = colored,
  precise,
  className,
}: ValueProps & {
  /** Null when unknown: the plain number without a symbol. */
  currency: string | null;
  compact?: boolean;
  signed?: boolean;
  /** Up to 8 decimals as stored, for prices of single transactions. */
  precise?: boolean;
}) {
  const n = toNumber(value);
  return (
    <span className={cn("tabular-nums", colored && gainLossClass(n), className)}>
      {formatAmount(n, currency, { compact, signed, precise })}
    </span>
  );
}

/** A percentage (already ×100) with sign; N/A when missing. */
export function Percent({ value, colored, className }: ValueProps) {
  const n = toNumber(value);
  return (
    <span className={cn("tabular-nums", colored && gainLossClass(n), className)}>
      {n == null ? "N/A" : formatPercent(n)}
    </span>
  );
}
