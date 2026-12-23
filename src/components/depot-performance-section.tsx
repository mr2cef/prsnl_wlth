"use client";

import { useState } from "react";

import { CHART_COLORS, ChartLegend, ChartPanel } from "@/components/chart-theme";
import { DepotKpiCards, DepotKpiSkeleton } from "@/components/depot-kpi-cards";
import { DepotPerformanceChart } from "@/components/depot-performance-chart";
import { EmptyState } from "@/components/empty-state";
import { FormWarning } from "@/components/form-message";
import { SectionHeader } from "@/components/page-header";
import { RangePicker, type RangeOption } from "@/components/range-picker";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { presetRange, type DateRange } from "@/lib/chart-range";
import { formatDate } from "@/lib/format";
import { SEARCH_DEBOUNCE_MS, useLoad } from "@/lib/use-load";

interface DepotPerformanceSectionProps {
  depotId: string;
  depotCurrency: string;
  hasTransactions: boolean;
  refreshKey?: number;
}

export function DepotPerformanceSection({
  depotId,
  depotCurrency,
  hasTransactions,
  refreshKey,
}: DepotPerformanceSectionProps) {
  const [option, setOption] = useState<RangeOption>("1Y");
  const [custom, setCustom] = useState<DateRange>({});
  const isCustom = option === "Custom";
  const range = isCustom ? custom : presetRange(option);
  const performance = useLoad(
    hasTransactions ? [depotId, refreshKey ?? 0, range.from ?? "", range.to ?? ""].join(":") : null,
    () => api.depots.performance(depotId, range),
    isCustom ? SEARCH_DEBOUNCE_MS : 0, // While a date is being typed
  );
  const { loading, error } = performance;
  const { points = [], kpis } = performance.data ?? {};

  const setCustomBound = (bound: keyof DateRange, value: string) =>
    setCustom((prev) => ({ ...prev, [bound]: value || undefined }));

  // Empty state: no transactions
  if (!hasTransactions) {
    return (
      <div className="space-y-2">
        <SectionHeader title="Performance" />
        <EmptyState
          title="No performance yet"
          description="Add transactions to see how the depot develops over time."
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <SectionHeader
        title="Performance"
        actions={<RangePicker value={option} onChange={setOption} options={["Custom"]} />}
      />
      {isCustom && (
        <div className="flex items-center justify-end gap-1.5">
          <Input
            type="date"
            value={custom.from ?? ""}
            onChange={(e) => setCustomBound("from", e.target.value)}
            className="h-7 w-36 px-1.5 text-xs tabular-nums"
            aria-label="From date"
          />
          <span className="text-xs text-muted-foreground">–</span>
          <Input
            type="date"
            value={custom.to ?? ""}
            onChange={(e) => setCustomBound("to", e.target.value)}
            className="h-7 w-36 px-1.5 text-xs tabular-nums"
            aria-label="To date"
          />
        </div>
      )}

      {/* Header and range controls stay while loading or after an error, so another
          range can be picked and custom dates keep their focus */}
      {loading ? (
        <>
          <DepotKpiSkeleton />
          <ChartPanel>
            <Skeleton className="h-[350px] w-full" />
          </ChartPanel>
        </>
      ) : error ? (
        <EmptyState
          title="Price history unavailable"
          description="Historical prices for your holdings could not be loaded."
        />
      ) : !kpis ? (
        <EmptyState
          title="No data in this range"
          description="Pick a longer time range or adjust the dates."
        />
      ) : (
        <>
          <FormWarning
            message={
              kpis.cashShortUntil &&
              `Cash was negative until ${formatDate(kpis.cashShortUntil)}, so deposits before that are missing. Returns that include this time are N/A.`
            }
          />
          <DepotKpiCards kpis={kpis} currency={depotCurrency} />
          <ChartPanel>
            <ChartLegend
              items={[
                { label: "Market value", color: CHART_COLORS.value },
                { label: "Invested", color: CHART_COLORS.invested, dashed: true },
              ]}
            />
            <DepotPerformanceChart data={points} />
          </ChartPanel>
        </>
      )}
    </div>
  );
}
