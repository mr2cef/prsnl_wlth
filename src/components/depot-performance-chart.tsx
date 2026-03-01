"use client";

import { useMemo } from "react";
import {
  ComposedChart,
  Area,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import { formatNumber } from "@/lib/format";
import type { ChartPoint } from "@/lib/performance";

interface DepotPerformanceChartProps {
  data: ChartPoint[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    dataKey: string;
    payload: ChartPoint;
  }>;
  label?: string;
  hasCash?: boolean;
}

function CustomTooltip({ active, payload, hasCash }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload;
  const gainLoss = point.totalDepotValue - point.investedCapital;
  const gainLossPct =
    point.investedCapital > 0
      ? ((point.totalDepotValue - point.investedCapital) / point.investedCapital) * 100
      : 0;
  const isPositive = gainLoss >= 0;

  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-md text-sm">
      <p className="font-medium mb-1">
        {format(parseISO(point.date), "MMM d, yyyy")}
      </p>
      <div className="space-y-0.5">
        <p className="text-muted-foreground">
          Total Value:{" "}
          <span className="text-foreground font-bold">
            {formatNumber(point.totalDepotValue)}
          </span>
        </p>
        <p className="text-muted-foreground">
          Stock Holdings:{" "}
          <span className="text-foreground font-medium">
            {formatNumber(point.stockHoldings)}
          </span>
        </p>
        {hasCash && (
          <p className="text-muted-foreground">
            Cash:{" "}
            <span className="text-foreground font-medium">
              {formatNumber(point.cashBalance)}
            </span>
          </p>
        )}
        <p className="text-muted-foreground">
          Invested:{" "}
          <span className="text-foreground font-medium">
            {formatNumber(point.investedCapital)}
          </span>
        </p>
        <p className="text-muted-foreground">
          Gain/Loss:{" "}
          <span
            className={`font-medium ${isPositive ? "text-green-500" : "text-red-500"}`}
          >
            {isPositive ? "+" : ""}{formatNumber(gainLoss)}{" "}
            ({isPositive ? "+" : ""}{gainLossPct.toFixed(2)}%)
          </span>
        </p>
      </div>
    </div>
  );
}

export function DepotPerformanceChart({
  data,
}: DepotPerformanceChartProps) {
  if (data.length === 0) return null;

  // Dynamic Y-axis domain (PERF-01)
  const yDomain = useMemo<[number, number]>(() => {
    if (data.length === 0) return [0, 1];
    const yMax = Math.max(
      ...data.map((p) => p.totalDepotValue),
      ...data.map((p) => p.investedCapital)
    );
    const yMin = Math.min(
      ...data.map((p) => Math.min(p.investedCapital, p.totalDepotValue))
    );
    const range = yMax - yMin || 1;
    const padding = range * 0.1;
    return [Math.max(0, yMin - padding), yMax + padding * 0.5];
  }, [data]);

  // Conditional cash area (PERF-02)
  const hasCash = data.some((p) => p.cashBalance > 0);

  // Gain/loss color for gap fill
  const last = data[data.length - 1];
  const isOverallPositive = last.totalDepotValue >= last.investedCapital;
  const gapFillColor = isOverallPositive
    ? "rgba(34, 197, 94, 0.25)"
    : "rgba(239, 68, 68, 0.25)";

  return (
    <ResponsiveContainer width="100%" height={350}>
      <ComposedChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <defs>
          <linearGradient id="investedGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
            <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0.05} />
          </linearGradient>
        </defs>

        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />

        <XAxis
          dataKey="date"
          tickFormatter={(d: string) => format(parseISO(d), "MMM yy")}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          minTickGap={40}
        />
        <YAxis
          domain={yDomain}
          tickFormatter={(v: number) => formatNumber(v, 0)}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={55}
        />

        <Tooltip content={<CustomTooltip hasCash={hasCash} />} />

        {/* Layer 1: Invested capital as subtle filled area (baseline reference) */}
        <Area
          type="monotone"
          dataKey="investedCapital"
          stroke="hsl(var(--chart-2))"
          strokeWidth={1}
          fill="url(#investedGradient)"
          dot={false}
          name="Invested Capital"
        />

        {/* Layer 2: Gap fill (green/red) between invested capital and total depot value */}
        <Area
          type="monotone"
          dataKey="totalDepotValue"
          stroke="none"
          strokeWidth={0}
          fill={gapFillColor}
          dot={false}
          name="Gap"
        />

        {/* Layer 3: Cash balance area (gray, only when hasCash) */}
        {hasCash && (
          <Area
            type="monotone"
            dataKey="cashBalance"
            stackId="depot"
            stroke="none"
            fill="rgba(120, 120, 120, 0.30)"
            dot={false}
            name="Cash"
          />
        )}

        {/* Layer 4: Stock holdings area (transparent — stacking for structure) */}
        <Area
          type="monotone"
          dataKey="stockHoldings"
          stackId="depot"
          stroke="none"
          fill="transparent"
          dot={false}
          name="Stock Holdings"
        />

        {/* Layer 5: Total depot value as bold line at top (PERF-03) */}
        <Line
          type="monotone"
          dataKey="totalDepotValue"
          stroke="hsl(var(--chart-1))"
          strokeWidth={2}
          dot={false}
          name="Total Value"
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
