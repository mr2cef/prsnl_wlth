"use client";

import { useState, useEffect } from "react";
import {
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  TooltipProps,
} from "recharts";
import { format, parseISO, subMonths, subYears } from "date-fns";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

interface StockPriceChartProps {
  ticker: string;
  currency: string | null;
  initialData: Array<{ date: string; close: number | null; volume: number | null }>;
}

type RangeKey = "1M" | "3M" | "6M" | "1Y" | "5Y" | "10Y" | "Total";

const RANGES: RangeKey[] = ["1M", "3M", "6M", "1Y", "5Y", "10Y", "Total"];

function getRangeTickFormat(range: RangeKey): string {
  if (range === "1M" || range === "3M" || range === "6M") return "MMM dd";
  return "MMM yy";
}

function getFromDate(range: RangeKey): Date | null {
  const now = new Date();
  switch (range) {
    case "1M":
      return subMonths(now, 1);
    case "3M":
      return subMonths(now, 3);
    case "6M":
      return subMonths(now, 6);
    case "1Y":
      return subYears(now, 1);
    case "5Y":
      return subYears(now, 5);
    case "10Y":
      return subYears(now, 10);
    case "Total":
      return null; // no from date = all history
  }
}

interface ChartDataPoint {
  date: string;
  close: number | null;
  volume: number | null;
}

function computeRangeChange(
  data: ChartDataPoint[],
  currency: string | null
): { label: string; isPositive: boolean } | null {
  if (data.length < 2) return null;

  const first = data.find((d) => d.close != null)?.close;
  const last = [...data].reverse().find((d) => d.close != null)?.close;

  if (first == null || last == null) return null;

  const absDiff = last - first;
  const pctDiff = (absDiff / first) * 100;
  const isPositive = absDiff >= 0;
  const sign = isPositive ? "+" : "";
  const formattedAbs = currency
    ? formatCurrency(absDiff, currency)
    : formatNumber(absDiff);
  const formattedPct = formatPercent(pctDiff);

  return {
    label: `${sign}${formattedAbs} (${formattedPct})`,
    isPositive,
  };
}

interface StockTooltipProps extends TooltipProps<number, string> {
  currency: string | null;
}

function StockTooltip({ active, payload, label, currency }: StockTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const priceEntry = payload.find((p) => p.dataKey === "close");
  const volumeEntry = payload.find((p) => p.dataKey === "volume");

  const price = priceEntry?.value as number | null | undefined;
  const volume = volumeEntry?.value as number | null | undefined;

  let formattedDate = label;
  try {
    formattedDate = format(parseISO(label as string), "MMM dd, yyyy");
  } catch {
    // keep original
  }

  return (
    <div className="bg-popover border border-border rounded-md p-3 shadow-md">
      <p className="text-xs text-muted-foreground mb-1">{formattedDate}</p>
      {price != null && (
        <p className="text-sm font-medium">
          {currency ? formatCurrency(price, currency) : formatNumber(price)}
        </p>
      )}
      {volume != null && (
        <p className="text-xs text-muted-foreground mt-0.5">
          Vol: {formatNumber(volume, 0)}
        </p>
      )}
    </div>
  );
}

export function StockPriceChart({ ticker, currency, initialData }: StockPriceChartProps) {
  const [activeRange, setActiveRange] = useState<RangeKey>("1Y");
  const [chartData, setChartData] = useState<ChartDataPoint[]>(initialData);
  const [isLoading, setIsLoading] = useState(initialData.length === 0);

  // Auto-fetch on mount when server had no cached data (new ticker)
  useEffect(() => {
    if (initialData.length === 0) {
      const to = new Date().toISOString().slice(0, 10);
      const from = subYears(new Date(), 1).toISOString().slice(0, 10);
      fetch(`/api/stocks/${ticker}/price-history?from=${from}&to=${to}`)
        .then((r) => r.ok ? r.json() : null)
        .then((json) => {
          if (json?.data?.length) setChartData(json.data);
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    }
  }, [ticker, initialData.length]);

  async function handleRangeChange(range: RangeKey) {
    setActiveRange(range);

    // For 1Y, revert to initialData without fetching
    if (range === "1Y") {
      setChartData(initialData);
      return;
    }

    setIsLoading(true);

    const to = new Date().toISOString().slice(0, 10);
    const fromDate = getFromDate(range);
    const from = fromDate ? fromDate.toISOString().slice(0, 10) : "1900-01-01";

    try {
      const res = await fetch(
        `/api/stocks/${ticker}/price-history?from=${from}&to=${to}`
      );
      if (res.ok) {
        const json = await res.json();
        setChartData(json.data ?? []);
      }
    } catch {
      // keep existing data on error
    } finally {
      setIsLoading(false);
    }
  }

  const rangeChange = computeRangeChange(chartData, currency);
  const tickFormat = getRangeTickFormat(activeRange);

  return (
    <div className="space-y-3">
      {/* Chart header row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {/* Range change summary */}
        {rangeChange && (
          <span
            className={
              rangeChange.isPositive ? "text-emerald-500 font-medium text-sm" : "text-red-500 font-medium text-sm"
            }
          >
            {rangeChange.label}
          </span>
        )}

        {/* Range selectors */}
        <div className="flex gap-1 flex-wrap">
          {RANGES.map((range) => (
            <Button
              key={range}
              variant={activeRange === range ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => handleRangeChange(range)}
              disabled={isLoading}
            >
              {range}
            </Button>
          ))}
        </div>
      </div>

      {/* Chart area */}
      {isLoading ? (
        <Skeleton className="h-[400px] w-full" />
      ) : (
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart
            data={chartData}
            margin={{ top: 4, right: 8, left: 8, bottom: 4 }}
          >
            <defs>
              <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--chart-1)"
                  stopOpacity={0.3}
                />
                <stop
                  offset="95%"
                  stopColor="var(--chart-1)"
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => {
                try {
                  return format(parseISO(d), tickFormat);
                } catch {
                  return d;
                }
              }}
              tick={{ fontSize: 11 }}
              minTickGap={40}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="price"
              domain={["auto", "auto"]}
              tickFormatter={(v: number) => formatNumber(v, 0)}
              tick={{ fontSize: 11 }}
              width={60}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="volume"
              hide={true}
            />
            <Tooltip
              content={<StockTooltip currency={currency} />}
              cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
            />
            <Bar
              yAxisId="volume"
              dataKey="volume"
              fill="hsl(var(--muted-foreground))"
              fillOpacity={0.2}
              isAnimationActive={false}
            />
            <Area
              yAxisId="price"
              dataKey="close"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fill="url(#priceGradient)"
              dot={false}
              connectNulls={true}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
