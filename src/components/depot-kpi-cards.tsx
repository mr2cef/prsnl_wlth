import { KpiGrid, KpiGridSkeleton } from "@/components/kpi-card";
import { GroupLabel } from "@/components/page-header";
import type { DepotKpis, PeriodReturn } from "@/lib/depot-kpis";
import { formatCurrency, formatPercent, formatUnvalued } from "@/lib/format";

/** Shared with the loading skeleton so both show the same labels. */
const RANGE_LABELS = [
  "Market value",
  "Start value",
  "Net deposits",
  "Gain / loss",
  "My return",
  "Time-weighted return",
  "Largest drawdown",
  "Dividends",
];
const START_LABELS = ["Invested", "Total gain / loss", "Return on invested", "Return per year"];
const COLUMNS = "grid-cols-2 lg:grid-cols-4";

function KpiGroups({ range, start }: { range: React.ReactNode; start: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <GroupLabel>Selected range</GroupLabel>
      {range}
      <GroupLabel className="pt-1">Since the start</GroupLabel>
      {start}
    </div>
  );
}

const returnKpi = (value: PeriodReturn | null) => ({
  value: formatPercent(value?.pct),
  gainLoss: value?.pct ?? null,
  hint: value?.annualPct != null ? `${formatPercent(value.annualPct)} per year` : undefined,
});

/** KPIs above the performance chart: of the selected range and since the first transaction. */
export function DepotKpiCards({ kpis, currency }: { kpis: DepotKpis; currency: string }) {
  const { range, sinceStart, atCost } = kpis;
  const money = (value: number) => formatCurrency(value, currency);
  const gain = (value: number) => ({
    value: formatCurrency(value, currency, { signed: true }),
    gainLoss: value,
  });
  const [value, start, deposits, gainLoss, own, timeWeighted, drawdown, dividends] = RANGE_LABELS;
  const [invested, totalGain, onInvested, perYear] = START_LABELS;

  return (
    <KpiGroups
      range={
        <KpiGrid
          className={COLUMNS}
          kpis={[
            {
              label: value,
              value: money(kpis.marketValue),
              note: formatUnvalued(atCost, "at cost"),
            },
            { label: start, value: money(range.startValue) },
            {
              label: deposits,
              value: money(range.netDeposits),
              help: "Money paid in minus money taken out in this range.",
            },
            {
              label: gainLoss,
              ...gain(range.gainLoss),
              help: "Market value minus start value and net deposits.",
            },
            {
              label: own,
              ...returnKpi(range.moneyWeighted),
              help: "What your money earned, weighted by how long it was invested (money-weighted, IRR).",
            },
            {
              label: timeWeighted,
              ...returnKpi(range.timeWeighted),
              help: "How the holdings did, regardless of when you paid money in (TWR). Comparable with a fund or an index.",
            },
            {
              label: drawdown,
              value: formatPercent(range.drawdownPct),
              gainLoss: range.drawdownPct,
              help: "Largest drop from a high within this range, without deposits and withdrawals.",
            },
            { label: dividends, value: money(range.dividends) },
          ]}
        />
      }
      start={
        <KpiGrid
          className={COLUMNS}
          kpis={[
            { label: invested, value: money(sinceStart.invested) },
            { label: totalGain, ...gain(sinceStart.gainLoss) },
            {
              label: onInvested,
              value: formatPercent(sinceStart.returnPct),
              gainLoss: sinceStart.returnPct,
              help: "Total gain relative to the money paid in.",
            },
            {
              label: perYear,
              value: formatPercent(sinceStart.annualPct),
              gainLoss: sinceStart.annualPct,
              help: "Money-weighted return per year; available after more than a year.",
            },
          ]}
        />
      }
    />
  );
}

export function DepotKpiSkeleton() {
  return (
    <KpiGroups
      range={<KpiGridSkeleton labels={RANGE_LABELS} className={COLUMNS} />}
      start={<KpiGridSkeleton labels={START_LABELS} className={COLUMNS} />}
    />
  );
}
