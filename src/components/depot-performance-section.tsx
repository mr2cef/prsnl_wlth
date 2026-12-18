"use client";

import { useMemo, useState } from "react";

import { CHART_COLORS, ChartLegend, ChartPanel } from "@/components/chart-theme";
import { DEPOT_KPI_COLUMNS, DEPOT_KPI_LABELS, DepotKpiCards } from "@/components/depot-kpi-cards";
import { DepotPerformanceChart } from "@/components/depot-performance-chart";
import { EmptyState } from "@/components/empty-state";
import { KpiGridSkeleton } from "@/components/kpi-card";
import { SectionHeader } from "@/components/page-header";
import { SegmentedControl } from "@/components/segmented-control";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import {
  filterByRange,
  presetRange,
  RANGE_PRESETS,
  type DateRange,
  type RangePreset,
} from "@/lib/chart-range";
import { useLoad } from "@/lib/use-load";

interface DepotPerformanceSectionProps {
  depotId: string;
  depotCurrency: string;
  hasTransactions: boolean;
  refreshKey?: number;
}

type RangeOption = RangePreset | "Custom";
const RANGE_OPTIONS: RangeOption[] = [...RANGE_PRESETS, "Custom"];

export function DepotPerformanceSection({
  depotId,
  depotCurrency,
  hasTransactions,
  refreshKey,
}: DepotPerformanceSectionProps) {
  const [option, setOption] = useState<RangeOption>("All");
  const [custom, setCustom] = useState<DateRange>({});
  const [showCustom, setShowCustom] = useState(false);
  const performance = useLoad(hasTransactions ? `${depotId}:${refreshKey ?? 0}` : null, () =>
    api.depots.performance(depotId),
  );
  // A failed load shows the empty state, like a depot without prices
  const { loading } = performance;
  const allData = useMemo(() => performance.data ?? [], [performance.data]);

  const visibleData = useMemo(
    () => filterByRange(allData, option === "Custom" ? custom : presetRange(option)),
    [allData, option, custom],
  );

  const selectOption = (next: RangeOption) => {
    setOption(next);
    if (next === "Custom") {
      setShowCustom((prev) => !prev);
    } else {
      setCustom({});
      setShowCustom(false);
    }
  };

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

  // Loading state
  if (loading) {
    return (
      <div className="space-y-2">
        <SectionHeader title="Performance" />
        <KpiGridSkeleton labels={DEPOT_KPI_LABELS} className={DEPOT_KPI_COLUMNS} />
        <ChartPanel>
          <Skeleton className="h-[350px] w-full" />
        </ChartPanel>
      </div>
    );
  }

  // Error or no price data state
  if (allData.length === 0) {
    return (
      <div className="space-y-2">
        <SectionHeader title="Performance" />
        <EmptyState
          title="Price history unavailable"
          description="Historical prices for your holdings could not be loaded."
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <SectionHeader
        title="Performance"
        actions={
          <div className="relative">
            <SegmentedControl
              label="Time range"
              options={RANGE_OPTIONS}
              value={option}
              onChange={selectOption}
            />
            {showCustom && (
              <div className="absolute top-full right-0 z-10 mt-1 flex items-center gap-1.5 rounded-md border bg-popover px-2 py-1.5 shadow-md">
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
          </div>
        }
      />

      {visibleData.length === 0 ? (
        <EmptyState
          title="No data in this range"
          description="Pick a longer time range or adjust the dates."
        />
      ) : (
        <>
          <DepotKpiCards data={visibleData} currency={depotCurrency} />
          <ChartPanel>
            <ChartLegend
              items={[
                { label: "Market value", color: CHART_COLORS.value },
                { label: "Invested", color: CHART_COLORS.invested, dashed: true },
              ]}
            />
            <DepotPerformanceChart data={visibleData} />
          </ChartPanel>
        </>
      )}
    </div>
  );
}
