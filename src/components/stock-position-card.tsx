import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";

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

export function StockPositionCard({
  positions,
  currency,
}: StockPositionCardProps) {
  if (positions.length === 0) return null;

  const displayCurrency = currency ?? positions[0].depotCurrency;

  if (positions.length === 1) {
    const pos = positions[0];
    return (
      <div className="rounded-lg border border-border p-4">
        <h2 className="text-lg font-semibold mb-3">Your Position</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Quantity</p>
            <p className="text-sm font-medium tabular-nums">
              {formatNumber(pos.quantity, 4)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Avg Cost</p>
            <p className="text-sm font-medium tabular-nums">
              {formatCurrency(pos.avgCost, displayCurrency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Market Value</p>
            <p className="text-sm font-medium tabular-nums">
              {formatCurrency(pos.marketValue, displayCurrency)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">P&L</p>
            <p
              className={`text-sm font-medium tabular-nums ${
                pos.pnl >= 0 ? "text-emerald-500" : "text-red-500"
              }`}
            >
              {formatCurrency(pos.pnl, displayCurrency)}{" "}
              <span className="text-xs">
                ({formatPercent(pos.pnlPercent)})
              </span>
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
      <h2 className="text-lg font-semibold mb-3">Your Position</h2>

      {/* Total quantity header */}
      <p className="text-sm text-muted-foreground mb-3">
        Total quantity:{" "}
        <span className="font-medium text-foreground tabular-nums">
          {formatNumber(totalQuantity, 4)}
        </span>{" "}
        shares across {positions.length} depots
      </p>

      {/* Per-depot table */}
      <div className="space-y-3">
        {positions.map((pos) => (
          <div
            key={pos.depotId}
            className="rounded-md border border-border/60 p-3"
          >
            <p className="text-sm font-medium mb-2">{pos.depotName}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Qty</p>
                <p className="text-sm tabular-nums">
                  {formatNumber(pos.quantity, 4)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Avg Cost</p>
                <p className="text-sm tabular-nums">
                  {formatCurrency(pos.avgCost, pos.depotCurrency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">
                  Market Value
                </p>
                <p className="text-sm tabular-nums">
                  {formatCurrency(pos.marketValue, pos.depotCurrency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">P&L</p>
                <p
                  className={`text-sm tabular-nums ${
                    pos.pnl >= 0 ? "text-emerald-500" : "text-red-500"
                  }`}
                >
                  {formatCurrency(pos.pnl, pos.depotCurrency)}{" "}
                  <span className="text-xs">
                    ({formatPercent(pos.pnlPercent)})
                  </span>
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
