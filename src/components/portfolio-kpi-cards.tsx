import { KpiGrid } from "@/components/kpi-card";
import type { CurrencyGroupSummary } from "@/lib/depot-summary";
import { formatCurrency, formatUnvalued, formatPercent } from "@/lib/format";

interface PortfolioKpiCardsProps {
  group: CurrencyGroupSummary;
}

/** Shared with the loading skeleton so both show the same labels. */
export const PORTFOLIO_KPI_LABELS = ["Market value", "Gain / loss", "Return"];
const [MARKET_VALUE, GAIN_LOSS, RETURN] = PORTFOLIO_KPI_LABELS;
export const PORTFOLIO_KPI_COLUMNS = "sm:grid-cols-3";

export function PortfolioKpiCards({ group }: PortfolioKpiCardsProps) {
  return (
    <KpiGrid
      className={PORTFOLIO_KPI_COLUMNS}
      kpis={[
        {
          label: MARKET_VALUE,
          value: formatCurrency(group.totalMarketValue, group.currency),
          note: formatUnvalued(group.excluded, "excluded"),
        },
        {
          label: GAIN_LOSS,
          value: formatCurrency(group.pnl, group.currency, { signed: true }),
          gainLoss: group.pnl,
        },
        { label: RETURN, value: formatPercent(group.pnlPct), gainLoss: group.pnlPct },
      ]}
    />
  );
}
