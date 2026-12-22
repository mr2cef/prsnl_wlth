"use client";

import { format, parseISO } from "date-fns";
import { useState } from "react";
import {
  ComposedChart,
  Bar,
  CartesianGrid,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  type TooltipContentProps,
} from "recharts";

import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_STYLE } from "@/components/chart-theme";
import { SegmentedControl } from "@/components/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import { presetRange, RANGE_PRESETS, type RangePreset } from "@/lib/chart-range";
import { formatAmount, formatCompact, gainLossClass, priceChange, formatDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

interface StockPriceChartProps {
  ticker: string;
  currency: string | null;
  initialData: Array<{ date: string; close: number | null; volume: number | null }>;
}

function getRangeTickFormat(range: RangePreset): string {
  if (range === "1M" || range === "3M" || range === "6M") return "MMM dd";
  return "MMM yy";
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

interface StockTooltipProps extends TooltipContentProps {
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
  const [activeRange, setActiveRange] = useState<RangePreset>("1Y");
  // 1Y comes with the page; other ranges, or 1Y when the server had none yet, load here
  const fromServer = activeRange === "1Y" && initialData.length > 0;
  const history = useLoad(fromServer ? null : `${ticker}:${activeRange}`, async () => {
    const to = new Date().toISOString().slice(0, 10);
    const from = presetRange(activeRange).from ?? "1900-01-01";
    const range = activeRange === "1Y" ? {} : { from, to }; // 1Y is the server's default
    return (await api.stocks.priceHistory(ticker, range)).data;
  });
  const isLoading = history.loading;
  const chartData: ChartDataPoint[] = fromServer ? initialData : (history.data ?? []);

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
          options={RANGE_PRESETS}
          value={activeRange}
          onChange={setActiveRange}
          disabled={isLoading}
          className="sm:ml-auto"
        />
      </div>

      {/* Chart area */}
      {isLoading ? (
        <Skeleton className="h-[400px] w-full" />
      ) : chartData.length === 0 ? (
        <div className="flex h-[400px] items-center justify-center text-sm text-muted-foreground">
          {history.error ? "Could not load price history" : "No price history for this range"}
        </div>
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
            <Tooltip
              content={(props) => <StockTooltip {...props} currency={currency} />}
              cursor={TOOLTIP_STYLE.cursor}
            />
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
