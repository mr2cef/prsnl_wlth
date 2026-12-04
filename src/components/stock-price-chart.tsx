"use client";

import { format, parseISO, subMonths, subYears } from "date-fns";
import { useState, useEffect } from "react";
import {
  ComposedChart,
  Bar,
  CartesianGrid,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  type TooltipProps,
} from "recharts";

import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_STYLE } from "@/components/chart-theme";
import { SegmentedControl } from "@/components/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { api, toastError } from "@/lib/api-client";
import { formatAmount, formatCompact, gainLossClass, priceChange, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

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

/** Change from the first to the last price in the selected range. */
function computeRangeChange(data: ChartDataPoint[], currency: string | null) {
  const closes = data.map((d) => d.close).filter((c) => c != null);
  return closes.length < 2 ? null : priceChange(closes[0], closes.at(-1), currency);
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
    formattedDate = formatDate(label as string);
  } catch {
    // keep original
  }

  return (
    <div className="rounded-md border border-border bg-popover p-3 shadow-md">
      <p className="mb-1 text-xs text-muted-foreground">{formattedDate}</p>
      {price != null && <p className="text-sm font-medium">{formatAmount(price, currency)}</p>}
      {volume != null && (
        <p className="mt-0.5 text-xs text-muted-foreground">Vol: {formatCompact(volume, 0)}</p>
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
      api.stocks
        .priceHistory(ticker) // defaults to the last year
        .then(({ data }) => {
          if (data.length) setChartData(data);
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
      const { data } = await api.stocks.priceHistory(ticker, { from, to });
      setChartData(data);
    } catch (err) {
      // The chart keeps the previous range
      toastError(err, "Could not load price history");
    } finally {
      setIsLoading(false);
    }
  }

  const rangeChange = computeRangeChange(chartData, currency);
  const tickFormat = getRangeTickFormat(activeRange);

  return (
    <div className="space-y-3">
      {/* Chart header row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        {/* Range change summary */}
        {rangeChange && (
          <span className={cn("text-sm font-medium", gainLossClass(rangeChange.diff))}>
            {rangeChange.label}
          </span>
        )}

        {/* Range selectors */}
        <SegmentedControl
          label="Time range"
          options={RANGES}
          value={activeRange}
          onChange={handleRangeChange}
          disabled={isLoading}
          className="sm:ml-auto"
        />
      </div>

      {/* Chart area */}
      {isLoading ? (
        <Skeleton className="h-[400px] w-full" />
      ) : (
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => {
                try {
                  return format(parseISO(d), tickFormat);
                } catch {
                  return d;
                }
              }}
              {...AXIS_PROPS}
              minTickGap={40}
            />
            <YAxis
              yAxisId="price"
              domain={["auto", "auto"]}
              tickFormatter={(v: number) => formatCompact(v, 0)}
              {...AXIS_PROPS}
              width={60}
            />
            <YAxis yAxisId="volume" hide={true} />
            <Tooltip content={<StockTooltip currency={currency} />} cursor={TOOLTIP_STYLE.cursor} />
            <Bar
              yAxisId="volume"
              dataKey="volume"
              fill="var(--muted-foreground)"
              fillOpacity={0.15}
              isAnimationActive={false}
            />
            <Line
              yAxisId="price"
              dataKey="close"
              stroke={CHART_COLORS.value}
              strokeWidth={1.5}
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
