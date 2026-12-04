import { SectionHeader } from "@/components/page-header";
import { Money } from "@/components/value";
import { formatCurrency, formatPercent, formatQuantity, gainLossClass } from "@/lib/format";

export interface DepotPosition {
  depotId: string;
  depotName: string;
  depotCurrency: string;
  quantity: number;
  avgCost: number;
  totalCost: number;
  marketValue: number; // quantity * currentPrice
  pnl: number; // marketValue - totalCost
  pnlPercent: number; // (marketValue - totalCost) / totalCost * 100
}

interface StockPositionCardProps {
  positions: DepotPosition[];
  currency: string | null; // stock's trading currency
}

export function StockPositionCard({ positions, currency }: StockPositionCardProps) {
  if (positions.length === 0) return null;

  const displayCurrency = currency ?? positions[0].depotCurrency;

  if (positions.length === 1) {
    const pos = positions[0];
    return (
      <div className="rounded-lg border border-border p-4">
        <SectionHeader title="Your position" className="mb-3" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Quantity</p>
            <p className="text-sm font-medium tabular-nums">
              {formatQuantity(String(pos.quantity))}
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Avg cost</p>
            <p className="text-sm font-medium tabular-nums">
              {formatCurrency(pos.avgCost, displayCurrency)}
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Market value</p>
            <p className="text-sm font-medium tabular-nums">
              {formatCurrency(pos.marketValue, displayCurrency)}
            </p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">P&L</p>
            <p className={`text-sm font-medium tabular-nums ${gainLossClass(pos.pnl)}`}>
              <Money value={pos.pnl} currency={displayCurrency} colored />{" "}
              <span className="text-xs">({formatPercent(pos.pnlPercent)})</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Multiple depots: per-depot breakdown
  // Note: Do NOT sum market values across depots if currencies differ (per research pitfall 5)
  const totalQuantity = positions.reduce((sum, p) => sum + p.quantity, 0);

  return (
    <div className="rounded-lg border border-border p-4">
      <SectionHeader title="Your position" className="mb-3" />

      {/* Total quantity header */}
      <p className="mb-3 text-sm text-muted-foreground">
        Total quantity:{" "}
        <span className="font-medium text-foreground tabular-nums">
          {formatQuantity(String(totalQuantity))}
        </span>{" "}
        shares across {positions.length} depots
      </p>

      {/* Per-depot table */}
      <div className="space-y-3">
        {positions.map((pos) => (
          <div key={pos.depotId} className="rounded-md border border-border/60 p-3">
            <p className="mb-2 text-sm font-medium">{pos.depotName}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <p className="mb-0.5 text-xs text-muted-foreground">Qty</p>
                <p className="text-sm tabular-nums">{formatQuantity(String(pos.quantity))}</p>
              </div>
              <div>
                <p className="mb-0.5 text-xs text-muted-foreground">Avg cost</p>
                <p className="text-sm tabular-nums">
                  {formatCurrency(pos.avgCost, pos.depotCurrency)}
                </p>
              </div>
              <div>
                <p className="mb-0.5 text-xs text-muted-foreground">Market value</p>
                <p className="text-sm tabular-nums">
                  {formatCurrency(pos.marketValue, pos.depotCurrency)}
                </p>
              </div>
              <div>
                <p className="mb-0.5 text-xs text-muted-foreground">P&L</p>
                <p className={`text-sm tabular-nums ${gainLossClass(pos.pnl)}`}>
                  <Money value={pos.pnl} currency={pos.depotCurrency} colored />{" "}
                  <span className="text-xs">({formatPercent(pos.pnlPercent)})</span>
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
