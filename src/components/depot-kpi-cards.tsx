"use client";

import { KpiGrid } from "@/components/kpi-card";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance";

interface DepotKpiCardsProps {
  data: ChartPoint[];
  currency: string;
}

export function DepotKpiCards({ data, currency }: DepotKpiCardsProps) {
  if (data.length === 0) return null;

  const first = data[0];
  const last = data[data.length - 1];

  const totalInvested = last.investedCapital;
  const totalValue = last.totalDepotValue;
  const gainLoss = totalValue - totalInvested;
  const totalReturnPct =
    totalInvested > 0 ? ((totalValue - totalInvested) / totalInvested) * 100 : 0;

  // CAGR: (totalDepotValue / investedCapital)^(1/years) - 1
  const daysBetween =
    (new Date(last.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24);
  const years = daysBetween / 365.25;
  const cagr =
    years > 0 && totalInvested > 0
      ? (Math.pow(totalValue / totalInvested, 1 / years) - 1) * 100
      : null;

  return (
    <KpiGrid
      className="grid-cols-2 md:flex"
      kpis={[
        { label: "Total Invested", value: formatCurrency(totalInvested, currency) },
        { label: "Market Value", value: formatCurrency(totalValue, currency) },
        { label: "Gain / Loss", value: formatCurrency(gainLoss, currency), gainLoss },
        { label: "Total Return", value: formatPercent(totalReturnPct), gainLoss: totalReturnPct },
        { label: "CAGR", value: cagr != null ? formatPercent(cagr) : "N/A", gainLoss: cagr },
      ]}
    />
  );
}
