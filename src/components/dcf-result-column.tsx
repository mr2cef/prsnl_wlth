import { Money } from "@/components/value";
import type { DcfValuation } from "@/lib/dcf";
import { formatNumber, formatPercent, gainLossClass } from "@/lib/format";
import { cn } from "@/lib/utils";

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
  const upside = (margin?.marginDollar ?? 0) >= 0;

  return (
    <div className="space-y-3 text-sm">
      <Metric label="Intrinsic value / share" className="text-lg font-semibold">
        <Money value={valuation.intrinsicValuePerShare} currency={currency} />
      </Metric>
      <Metric label="Market price">
        <Money value={currentPrice} currency={currency} />
      </Metric>
      {margin && (
        <>
          <Metric label="Margin of safety (%)" className={color}>
            {formatPercent(margin.marginPct, 1)}
          </Metric>
          <Metric label="Margin of safety" className={color}>
            <Money value={margin.marginDollar} currency={currency} />
          </Metric>
          <Metric label={upside ? "Upside" : "Downside"} className={cn("font-semibold", color)}>
            {formatNumber(Math.abs(margin.marginPct), 1)}% {upside ? "upside" : "downside"}
          </Metric>
        </>
      )}
    </div>
  );
}
