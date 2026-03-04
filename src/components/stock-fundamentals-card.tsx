import { formatKpi } from "@/lib/format-kpi";
import { formatNumber, formatPercent } from "@/lib/format";
import { formatDistanceToNow } from "date-fns";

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
  { label: "Div. Yield", key: "dividendYield" as const },
  { label: "EPS", key: "eps" as const },
  { label: "Revenue", key: "revenue" as const },
  { label: "FCF", key: "freeCashFlow" as const },
  { label: "Market Cap", key: "marketCap" as const },
];

function formatKpiValue(
  key: keyof Omit<StockFundamentalsCardProps, "fetchedAt">,
  props: StockFundamentalsCardProps
): string {
  const value = props[key];

  if (key === "dividendYield") {
    if (value == null) return "—";
    return formatPercent(value * 100);
  }

  if (key === "revenue" || key === "freeCashFlow" || key === "marketCap") {
    if (value == null) return "—";
    return formatNumber(value);
  }

  // Ratio values: peRatio, pbRatio, debtEquity, evEbitda, eps
  if (value == null) return "—";
  return formatKpi(value.toFixed(2));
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
      <h2 className="text-lg font-semibold mb-3">Fundamentals</h2>
      <div className="rounded-lg border border-border p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {KPI_ITEMS.map(({ label, key }) => (
            <div key={key}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-sm font-medium font-[tabular-nums]">
                {formatKpiValue(key, props)}
              </p>
            </div>
          ))}
        </div>
        {updatedAgo && (
          <p className="text-xs text-muted-foreground mt-3">
            Updated {updatedAgo}
          </p>
        )}
      </div>
    </div>
  );
}
