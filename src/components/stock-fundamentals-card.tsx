import { formatDistanceToNow } from "date-fns";

import { SectionHeader } from "@/components/page-header";
import { formatCompact } from "@/lib/format";
import { formatKpi, formatYield } from "@/lib/format-kpi";

interface StockFundamentalsCardProps {
  peRatio: number | null;
  pbRatio: number | null;
  debtEquity: number | null;
  evEbitda: number | null;
  dividendYield: number | null;
  eps: number | null;
  revenue: number | null;
  freeCashFlow: number | null;
  marketCap: number | null;
  fetchedAt: string | null; // ISO string
}

const KPI_ITEMS = [
  { label: "P/E", key: "peRatio" as const },
  { label: "P/B", key: "pbRatio" as const },
  { label: "D/E", key: "debtEquity" as const },
  { label: "EV/EBITDA", key: "evEbitda" as const },
  { label: "Div. yield", key: "dividendYield" as const },
  { label: "EPS", key: "eps" as const },
  { label: "Revenue", key: "revenue" as const },
  { label: "FCF", key: "freeCashFlow" as const },
  { label: "Market cap", key: "marketCap" as const },
];

function formatKpiValue(
  key: keyof Omit<StockFundamentalsCardProps, "fetchedAt">,
  props: StockFundamentalsCardProps,
): string {
  const value = props[key];

  if (key === "dividendYield") {
    return formatYield(value);
  }

  if (key === "revenue" || key === "freeCashFlow" || key === "marketCap") {
    return formatCompact(value);
  }

  // Ratio values: peRatio, pbRatio, debtEquity, evEbitda, eps
  return formatKpi(value == null ? null : value.toFixed(2));
}

export function StockFundamentalsCard(props: StockFundamentalsCardProps) {
  const { fetchedAt } = props;

  let updatedAgo: string | null = null;
  if (fetchedAt) {
    try {
      updatedAgo = formatDistanceToNow(new Date(fetchedAt), { addSuffix: true });
    } catch {
      // ignore date parse error
    }
  }

  return (
    <div>
      <SectionHeader title="Fundamentals" className="mb-3" />
      <div className="rounded-lg border border-border p-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {KPI_ITEMS.map(({ label, key }) => (
            <div key={key}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-sm font-medium tabular-nums">{formatKpiValue(key, props)}</p>
            </div>
          ))}
        </div>
        {updatedAgo && <p className="mt-3 text-xs text-muted-foreground">Updated {updatedAgo}</p>}
      </div>
    </div>
  );
}
