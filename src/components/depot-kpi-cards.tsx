import { KpiGrid } from "@/components/kpi-card";
import { depotKpis } from "@/lib/depot-kpis";
import { formatCurrency, formatPercent, formatUnvalued } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance-timeline";

interface DepotKpiCardsProps {
  data: ChartPoint[];
  currency: string;
}

/** Shared with the loading skeleton so both show the same labels. */
export const DEPOT_KPI_LABELS = ["Invested", "Market value", "Gain / loss", "Return", "CAGR"];
const [INVESTED, MARKET_VALUE, GAIN_LOSS, RETURN, CAGR] = DEPOT_KPI_LABELS;
export const DEPOT_KPI_COLUMNS = "grid-cols-2 md:grid-cols-5";

export function DepotKpiCards({ data, currency }: DepotKpiCardsProps) {
  const kpis = depotKpis(data);
  if (!kpis) return null;
  const { invested, marketValue, gainLoss, returnPct, cagrPct, atCost } = kpis;

  return (
    <KpiGrid
      className={DEPOT_KPI_COLUMNS}
      kpis={[
        { label: INVESTED, value: formatCurrency(invested, currency) },
        {
          label: MARKET_VALUE,
          value: formatCurrency(marketValue, currency),
          note: formatUnvalued(atCost, "at cost"),
        },
        { label: GAIN_LOSS, value: formatCurrency(gainLoss, currency, { signed: true }), gainLoss },
        { label: RETURN, value: formatPercent(returnPct), gainLoss: returnPct },
        { label: CAGR, value: formatPercent(cagrPct), gainLoss: cagrPct },
      ]}
    />
  );
}
