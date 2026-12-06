"use client";

import { subMonths, subYears, format } from "date-fns";
import { useState, useEffect, useCallback } from "react";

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
import type { ChartPoint } from "@/lib/performance-timeline";

interface DepotPerformanceSectionProps {
  depotId: string;
  depotCurrency: string;
  hasTransactions: boolean;
  refreshKey?: number;
}

type TimePreset = "1M" | "3M" | "6M" | "1Y" | "All" | "Custom";

const TIME_PRESETS: Exclude<TimePreset, "Custom">[] = ["1M", "3M", "6M", "1Y", "All"];
const RANGE_OPTIONS: TimePreset[] = [...TIME_PRESETS, "Custom"];

function getPresetDate(preset: Exclude<TimePreset, "Custom">): Date | null {
  const now = new Date();
  switch (preset) {
    case "1M":
      return subMonths(now, 1);
    case "3M":
      return subMonths(now, 3);
    case "6M":
      return subMonths(now, 6);
    case "1Y":
      return subYears(now, 1);
    case "All":
      return null;
  }
}

export function DepotPerformanceSection({
  depotId,
  depotCurrency,
  hasTransactions,
  refreshKey,
}: DepotPerformanceSectionProps) {
  const [allData, setAllData] = useState<ChartPoint[]>([]);
  const [visibleData, setVisibleData] = useState<ChartPoint[]>([]);
  const [activePreset, setActivePreset] = useState<TimePreset>("All");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!hasTransactions) {
      setLoading(false);
      return;
    }

    async function fetchData() {
      try {
        const data = await api.depots.performance(depotId);
        setAllData(data);
        setVisibleData(data);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [depotId, hasTransactions, refreshKey]);

  const applyPreset = useCallback(
    (preset: Exclude<TimePreset, "Custom">) => {
      setActivePreset(preset);
      setCustomFrom("");
      setCustomTo("");
      setShowCustom(false);
      const fromDate = getPresetDate(preset);

      if (!fromDate) {
        setVisibleData(allData);
        return;
      }

      const fromStr = format(fromDate, "yyyy-MM-dd");
      const filtered = allData.filter((point) => point.date >= fromStr);
      setVisibleData(filtered.length > 0 ? filtered : allData);
    },
    [allData],
  );

  const applyCustomRange = useCallback(
    (from: string, to: string) => {
      if (!from && !to) return;
      setActivePreset("Custom");
      const filtered = allData.filter((point) => {
        if (from && point.date < from) return false;
        if (to && point.date > to) return false;
        return true;
      });
      setVisibleData(filtered.length > 0 ? filtered : allData);
    },
    [allData],
  );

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
  if (error || (allData.length === 0 && hasTransactions)) {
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
              value={activePreset}
              onChange={(preset) =>
                preset === "Custom" ? setShowCustom((prev) => !prev) : applyPreset(preset)
              }
            />
            {showCustom && (
              <div className="absolute top-full right-0 z-10 mt-1 flex items-center gap-1.5 rounded-md border bg-popover px-2 py-1.5 shadow-md">
                <Input
                  type="date"
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    applyCustomRange(e.target.value, customTo);
                  }}
                  className="h-7 w-36 px-1.5 text-xs tabular-nums"
                  aria-label="From date"
                />
                <span className="text-xs text-muted-foreground">–</span>
                <Input
                  type="date"
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    applyCustomRange(customFrom, e.target.value);
                  }}
                  className="h-7 w-36 px-1.5 text-xs tabular-nums"
                  aria-label="To date"
                />
              </div>
            )}
          </div>
        }
      />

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
    </div>
  );
}
