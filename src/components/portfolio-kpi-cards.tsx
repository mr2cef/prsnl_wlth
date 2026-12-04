import { KpiGrid } from "@/components/kpi-card";
import { formatCurrency, formatPercent } from "@/lib/format";

export interface CurrencyGroupSummary {
  currency: string;
  /** Null when a depot's cash is unknown (missing FX rate). */
  totalMarketValue: number | null;
  totalInvested: number | null;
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
      className="sm:grid-cols-3"
      kpis={[
        {
          label: "Market value",
          value: formatCurrency(group.totalMarketValue, group.currency),
        },
        {
          label: "Gain / loss",
          value: formatCurrency(group.pnl, group.currency, { signed: true }),
          gainLoss: group.pnl,
        },
        { label: "Return", value: formatPercent(group.pnlPct), gainLoss: group.pnlPct },
      ]}
    />
  );
}
