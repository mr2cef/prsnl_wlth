import type { DcfValuation } from "@/lib/dcf";
import { formatCurrency, formatNumber, gainLossClass } from "@/lib/format";
import { cn } from "@/lib/utils";

/** An amount in the stock's currency, or a plain number when the currency is unknown. */
export function DcfAmount({ value, currency }: { value: number; currency: string | null }) {
  return <>{currency ? formatCurrency(value, currency) : formatNumber(value)}</>;
}

function Metric({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className={cn("font-medium tabular-nums", className)}>{children}</p>
    </div>
  );
}

/** Intrinsic value against the market price for one set of inputs. */
export function DcfResultColumn({
  valuation,
  currentPrice,
  currency,
}: {
  valuation: DcfValuation;
  currentPrice: number | null;
  currency: string | null;
}) {
  const { margin } = valuation;
  const color = gainLossClass(margin?.marginDollar);
  const direction = (margin?.marginDollar ?? 0) >= 0 ? "Upside" : "Downside";

  return (
    <div className="space-y-3 text-sm">
      <Metric label="Intrinsic Value / Share" className="text-lg font-semibold">
        <DcfAmount value={valuation.intrinsicValuePerShare} currency={currency} />
      </Metric>
      <Metric label="Current Market Price">
        {currentPrice != null ? <DcfAmount value={currentPrice} currency={currency} /> : "N/A"}
      </Metric>
      {margin && (
        <>
          <Metric label="Margin of Safety (%)" className={color}>
            {margin.marginPct.toFixed(1)}%
          </Metric>
          <Metric label="Margin of Safety (amount)" className={color}>
            <DcfAmount value={margin.marginDollar} currency={currency} />
          </Metric>
          <Metric label={direction} className={cn("font-semibold", color)}>
            {Math.abs(margin.marginPct).toFixed(1)}% {direction}
          </Metric>
        </>
      )}
    </div>
  );
}
