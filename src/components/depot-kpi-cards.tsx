"use client";

import { KpiGrid } from "@/components/kpi-card";
import { formatCurrency, formatPercent, formatUnvalued } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance-timeline";

interface DepotKpiCardsProps {
  data: ChartPoint[];
  currency: string;
  /** Valued at cost in the timeline, so gains would be guesses: shown as N/A. */
  unpricedTickers: string[];
}

/** Shared with the loading skeleton so both show the same labels. */
export const DEPOT_KPI_LABELS = ["Invested", "Market value", "Gain / loss", "Return", "CAGR"];
const [INVESTED, MARKET_VALUE, GAIN_LOSS, RETURN, CAGR] = DEPOT_KPI_LABELS;
export const DEPOT_KPI_COLUMNS = "grid-cols-2 md:grid-cols-5";

export function DepotKpiCards({ data, currency, unpricedTickers }: DepotKpiCardsProps) {
  if (data.length === 0) return null;

  const first = data[0];
  const last = data[data.length - 1];

  const totalInvested = last.investedCapital;
  const totalValue = last.totalDepotValue;
  const estimated = unpricedTickers.length > 0;
  const gainLoss = estimated ? null : totalValue - totalInvested;
  const totalReturnPct =
    !estimated && totalInvested > 0 ? ((totalValue - totalInvested) / totalInvested) * 100 : null;

  // CAGR: (totalDepotValue / investedCapital)^(1/years) - 1. Under a year it would
  // extrapolate a few weeks into an annual rate, so it stays N/A.
  const daysBetween =
    (new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24);
  const years = daysBetween / 365.25;
  const cagr =
    !estimated && daysBetween >= 365 && totalInvested > 0
      ? (Math.pow(totalValue / totalInvested, 1 / years) - 1) * 100
      : null;

  return (
    <KpiGrid
      className={DEPOT_KPI_COLUMNS}
      kpis={[
        { label: INVESTED, value: formatCurrency(totalInvested, currency) },
        {
          label: MARKET_VALUE,
          value: formatCurrency(totalValue, currency),
          note: formatUnvalued(unpricedTickers, "at cost"),
        },
        { label: GAIN_LOSS, value: formatCurrency(gainLoss, currency, { signed: true }), gainLoss },
        { label: RETURN, value: formatPercent(totalReturnPct), gainLoss: totalReturnPct },
        { label: CAGR, value: formatPercent(cagr), gainLoss: cagr },
      ]}
    />
  );
}
