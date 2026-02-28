import { Card, CardContent } from "@/components/ui/card";

export interface CurrencyGroupSummary {
  currency: string;
  totalMarketValue: number;
  totalInvested: number;
  pnl: number;
  pnlPct: number;
}

interface PortfolioKpiCardsProps {
  group: CurrencyGroupSummary;
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export function PortfolioKpiCards({ group }: PortfolioKpiCardsProps) {
  const kpis = [
    {
      label: "Total Market Value",
      value: formatCurrency(group.totalMarketValue, group.currency),
      colored: false,
    },
    {
      label: "Total P&L",
      value: `${group.pnl >= 0 ? "+" : ""}${formatCurrency(group.pnl, group.currency)}`,
      colored: true,
      positive: group.pnl >= 0,
    },
    {
      label: "Total Return",
      value: formatPercent(group.pnlPct),
      colored: true,
      positive: group.pnlPct >= 0,
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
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
