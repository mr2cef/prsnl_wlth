import { DualCurrencyValue } from "@/components/dual-currency-value";
import { SectionHeader } from "@/components/page-header";
import { Percent } from "@/components/value";
import { formatCurrency, formatQuantity } from "@/lib/format";
import type { DepotPosition } from "@/lib/stock/stock-page";

interface StockPositionCardProps {
  positions: DepotPosition[];
  /** Trading currency of the stock, for the average cost. */
  currency: string | null;
}

/** The user's open positions in this stock, one row per depot, valued as on the depot page. */
export function StockPositionCard({ positions, currency }: StockPositionCardProps) {
  if (positions.length === 0) return null;
  const several = positions.length > 1;
  // Quantities add up across depots; amounts in different depot currencies do not
  const totalQuantity = positions.reduce((sum, p) => sum + Number(p.holding.quantity), 0);

  return (
    <div className="rounded-lg border border-border p-4">
      <SectionHeader title="Your position" className="mb-3" />
      {several && (
        <p className="mb-3 text-sm text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">
            {formatQuantity(totalQuantity)}
          </span>{" "}
          shares across {positions.length} depots
        </p>
      )}
      <div className="space-y-4">
        {positions.map(({ depotId, depotName, depotCurrency, holding }) => (
          <div key={depotId}>
            {several && <p className="mb-2 text-sm font-medium">{depotName}</p>}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field label="Quantity">{formatQuantity(holding.quantity)}</Field>
              <Field label="Avg cost">
                {formatCurrency(Number(holding.avgCost), currency ?? depotCurrency)}
              </Field>
              <Field label="Market value">
                <DualCurrencyValue
                  native={holding.nativeMarketValue}
                  converted={holding.convertedMarketValue}
                  currency={holding.currency}
                  fxRate={holding.fxRate}
                  depotCurrency={depotCurrency}
                />
              </Field>
              <Field label="P&L">
                <DualCurrencyValue
                  native={holding.unrealizedPnl}
                  converted={holding.convertedPnl}
                  currency={holding.currency}
                  fxRate={holding.fxRate}
                  depotCurrency={depotCurrency}
                  colored
                />
                <Percent value={holding.unrealizedPnlPct} colored className="text-xs" />
              </Field>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs text-muted-foreground">{label}</p>
      <div className="text-sm font-medium tabular-nums">{children}</div>
    </div>
  );
}
