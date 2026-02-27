"use client";

import {
  ComposedChart,
  Area,
  Line,
  Brush,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";
import type { ChartPoint } from "@/lib/performance";

interface DepotPerformanceChartProps {
  data: ChartPoint[];
  onBrushChange?: (startIndex: number, endIndex: number) => void;
}

function formatCurrencyShort(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(0);
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    dataKey: string;
    payload: ChartPoint;
  }>;
  label?: string;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload;
  const gainLoss = point.marketValue - point.investedCapital;
  const gainLossPct =
    point.investedCapital > 0
      ? ((point.marketValue - point.investedCapital) / point.investedCapital) * 100
      : 0;
  const isPositive = gainLoss >= 0;

  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-md text-sm">
      <p className="font-medium mb-1">
        {format(parseISO(point.date), "MMM d, yyyy")}
      </p>
      <div className="space-y-0.5">
        <p className="text-muted-foreground">
          Invested:{" "}
          <span className="text-foreground font-medium">
            {point.investedCapital.toLocaleString("de-DE", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        </p>
        <p className="text-muted-foreground">
          Market Value:{" "}
          <span className="text-foreground font-medium">
            {point.marketValue.toLocaleString("de-DE", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        </p>
        <p className="text-muted-foreground">
          Gain/Loss:{" "}
          <span
            className={`font-medium ${isPositive ? "text-green-500" : "text-red-500"}`}
          >
            {isPositive ? "+" : ""}
            {gainLoss.toLocaleString("de-DE", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}{" "}
            ({isPositive ? "+" : ""}
            {gainLossPct.toFixed(2)}%)
          </span>
        </p>
      </div>
    </div>
  );
}

export function DepotPerformanceChart({
  data,
  onBrushChange,
}: DepotPerformanceChartProps) {
  if (data.length === 0) return null;

  // Determine overall gain/loss for gap fill color
  const last = data[data.length - 1];
  const isOverallPositive = last.marketValue >= last.investedCapital;
  const gapFillColor = isOverallPositive
    ? "rgba(34, 197, 94, 0.12)"
    : "rgba(239, 68, 68, 0.12)";
  const gapStrokeColor = isOverallPositive
    ? "rgba(34, 197, 94, 0.4)"
    : "rgba(239, 68, 68, 0.4)";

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
          tickFormatter={formatCurrencyShort}
          tick={{ fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={55}
        />

        <Tooltip content={<CustomTooltip />} />

        {/* Invested capital as subtle filled area */}
        <Area
          type="monotone"
          dataKey="investedCapital"
          stroke="hsl(var(--chart-2))"
          strokeWidth={1}
          fill="url(#investedGradient)"
          dot={false}
          name="Invested Capital"
        />

        {/* Gap area between market value and invested capital */}
        <Area
          type="monotone"
          dataKey="marketValue"
          stroke={gapStrokeColor}
          strokeWidth={0}
          fill={gapFillColor}
          dot={false}
          name="Gap"
        />

        {/* Market value as bold line */}
        <Line
          type="monotone"
          dataKey="marketValue"
          stroke="hsl(var(--chart-1))"
          strokeWidth={2}
          dot={false}
          name="Market Value"
        />

        <Brush
          dataKey="date"
          height={25}
          stroke="hsl(var(--border))"
          tickFormatter={(d: string) => format(parseISO(d), "MMM yy")}
          onChange={(range) => {
            if (
              onBrushChange &&
              range &&
              typeof range.startIndex === "number" &&
              typeof range.endIndex === "number"
            ) {
              onBrushChange(range.startIndex, range.endIndex);
            }
          }}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
