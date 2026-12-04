import { KpiGrid } from "@/components/kpi-card";
import { formatCurrency, formatPercent } from "@/lib/format";

export interface CurrencyGroupSummary {
  currency: string;
  totalMarketValue: number;
  totalInvested: number;
  /** Null while prices or FX rates are missing. */
  pnl: number | null;
  pnlPct: number | null;
}

interface PortfolioKpiCardsProps {
  group: CurrencyGroupSummary;
}

export function PortfolioKpiCards({ group }: PortfolioKpiCardsProps) {
  return (
    <KpiGrid
      className="grid-cols-3"
      kpis={[
        {
          label: "Total Market Value",
          value: formatCurrency(group.totalMarketValue, group.currency),
        },
        {
          label: "Total P&L",
          value: formatCurrency(group.pnl, group.currency),
          gainLoss: group.pnl,
        },
        { label: "Total Return", value: formatPercent(group.pnlPct), gainLoss: group.pnlPct },
      ]}
    />
  );
}
