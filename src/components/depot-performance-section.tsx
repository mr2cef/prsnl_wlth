"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp } from "lucide-react";
import { subMonths, subYears, format } from "date-fns";
import { DepotPerformanceChart } from "@/components/depot-performance-chart";
import { DepotKpiCards } from "@/components/depot-kpi-cards";
import type { ChartPoint } from "@/lib/performance";

interface DepotPerformanceSectionProps {
  depotId: string;
  depotCurrency: string;
  hasTransactions: boolean;
  refreshKey?: number;
}

type TimePreset = "1M" | "3M" | "6M" | "1Y" | "All" | "Custom";

const TIME_PRESETS: Exclude<TimePreset, "Custom">[] = ["1M", "3M", "6M", "1Y", "All"];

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
        const res = await fetch(`/api/depots/${depotId}/performance`);
        if (!res.ok) throw new Error("Failed to fetch");
        const data: ChartPoint[] = await res.json();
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
        <h2 className="text-lg font-semibold text-foreground">Performance</h2>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <TrendingUp className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-muted-foreground font-medium">
              History starts accumulating from today
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Add transactions to see your performance over time
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Loading state
  if (loading) {
    return (
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Performance</h2>
        <div className="grid grid-cols-2 gap-3 md:flex md:gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="py-3">
              <CardContent className="px-4 py-0">
                <Skeleton className="h-3 w-16 mb-1" />
                <Skeleton className="h-5 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="py-6">
            <Skeleton className="h-[350px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Error or no price data state
  if (error || (allData.length === 0 && hasTransactions)) {
    return (
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Performance</h2>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <TrendingUp className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-muted-foreground font-medium">
              Price history unavailable for your holdings
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Historical price data could not be loaded
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-foreground">Performance</h2>
        <div className="flex flex-wrap items-center gap-1">
          {TIME_PRESETS.map((preset) => (
            <Button
              key={preset}
              variant={activePreset === preset ? "default" : "outline"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => applyPreset(preset)}
            >
              {preset}
            </Button>
          ))}
          <div className="relative">
            <Button
              variant={activePreset === "Custom" ? "default" : "outline"}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setShowCustom((prev) => !prev)}
            >
              Custom
            </Button>
            {showCustom && (
              <div className="absolute right-0 top-full mt-1 z-10 flex items-center gap-1.5 rounded-md border bg-background px-2 py-1.5 shadow-md">
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    applyCustomRange(e.target.value, customTo);
                  }}
                  className="h-7 px-1.5 text-xs border rounded bg-background text-foreground"
                  aria-label="From date"
                />
                <span className="text-muted-foreground text-xs">–</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    applyCustomRange(customFrom, e.target.value);
                  }}
                  className="h-7 px-1.5 text-xs border rounded bg-background text-foreground"
                  aria-label="To date"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <DepotKpiCards
        data={visibleData}
        currency={depotCurrency}
        totalDividends={visibleData.length > 0 ? visibleData[visibleData.length - 1].dividendAccumulated : 0}
      />

      <Card>
        <CardContent className="pt-4 pb-2">
          <DepotPerformanceChart data={visibleData} />
        </CardContent>
      </Card>
    </div>
  );
}
