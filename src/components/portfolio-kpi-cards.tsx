import { KpiGrid } from "@/components/kpi-card";
import type { CurrencyGroupSummary } from "@/lib/depot-summary";
import { formatCurrency, formatUnvalued, formatPercent } from "@/lib/format";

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
          note: formatUnvalued(group.excluded, "excluded"),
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
