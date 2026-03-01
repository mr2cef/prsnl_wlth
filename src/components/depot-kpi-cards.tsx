"use client";

import { Card, CardContent } from "@/components/ui/card";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance";

interface DepotKpiCardsProps {
  data: ChartPoint[];
  currency: string;
  totalDividends?: number;
}

export function DepotKpiCards({ data, currency, totalDividends = 0 }: DepotKpiCardsProps) {
  if (data.length === 0) return null;

  const first = data[0];
  const last = data[data.length - 1];

  const totalInvested = last.investedCapital;
  const marketValue = last.marketValue;
  const gainLoss = marketValue - totalInvested + totalDividends;
  const totalReturnPct =
    totalInvested > 0 ? ((marketValue - totalInvested + totalDividends) / totalInvested) * 100 : 0;

  // CAGR: ((marketValue + totalDividends) / investedCapital)^(1/years) - 1
  const daysBetween =
    (new Date(last.date).getTime() - new Date(first.date).getTime()) /
    (1000 * 60 * 60 * 24);
  const years = daysBetween / 365.25;
  const cagr =
    years > 0 && totalInvested > 0
      ? (Math.pow((marketValue + totalDividends) / totalInvested, 1 / years) - 1) * 100
      : null;

  const kpis = [
    {
      label: "Total Invested",
      value: formatCurrency(totalInvested, currency),
      colored: false,
    },
    {
      label: "Market Value",
      value: formatCurrency(marketValue, currency),
      colored: false,
    },
    {
      label: "Gain / Loss",
      value: formatCurrency(gainLoss, currency),
      colored: true,
      positive: gainLoss >= 0,
    },
    {
      label: "Total Return",
      value: formatPercent(totalReturnPct),
      colored: true,
      positive: totalReturnPct >= 0,
    },
    {
      label: "CAGR",
      value: cagr != null ? formatPercent(cagr) : "N/A",
      colored: cagr != null,
      positive: cagr != null && cagr >= 0,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 md:flex md:gap-3">
      {kpis.map((kpi) => (
        <Card key={kpi.label} className="py-3">
          <CardContent className="px-4 py-0">
            <p className="text-xs text-muted-foreground">{kpi.label}</p>
            <p
              className={`text-2xl font-bold tabular-nums mt-0.5 ${
                kpi.colored
                  ? kpi.positive
                    ? "text-green-500"
                    : "text-red-500"
                  : "text-foreground"
              }`}
            >
              {kpi.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
