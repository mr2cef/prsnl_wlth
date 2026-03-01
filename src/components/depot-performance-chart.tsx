"use client";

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
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload;
  const gainLoss = point.totalReturn - point.investedCapital;
  const gainLossPct =
    point.investedCapital > 0
      ? ((point.totalReturn - point.investedCapital) / point.investedCapital) * 100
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
            {formatNumber(point.investedCapital)}
          </span>
        </p>
        <p className="text-muted-foreground">
          Market Value:{" "}
          <span className="text-foreground font-medium">
            {formatNumber(point.marketValue)}
          </span>
        </p>
        {point.dividendAccumulated > 0 && (
          <p className="text-muted-foreground">
            Dividends:{" "}
            <span className="text-foreground font-medium">
              {formatNumber(point.dividendAccumulated)}
            </span>
          </p>
        )}
        <p className="text-muted-foreground">
          Total Return:{" "}
          <span
            className={`font-medium ${isPositive ? "text-green-500" : "text-red-500"}`}
          >
            {formatNumber(gainLoss)}{" "}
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

  // Determine overall gain/loss for gap fill color (based on total return including dividends)
  const last = data[data.length - 1];
  const isOverallPositive = last.totalReturn >= last.investedCapital;
  const hasDividends = data.some((p) => p.dividendAccumulated > 0);
  const gapFillColor = isOverallPositive
    ? "rgba(34, 197, 94, 0.25)"
    : "rgba(239, 68, 68, 0.25)";
  const gapStrokeColor = isOverallPositive
    ? "rgba(34, 197, 94, 0.6)"
    : "rgba(239, 68, 68, 0.6)";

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
          tickFormatter={(v: number) => formatNumber(v, 0)}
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

        {/* Gap area between total return and invested capital */}
        <Area
          type="monotone"
          dataKey="totalReturn"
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

        {/* Total return line (market value + dividends) — only render if dividends exist */}
        {hasDividends && (
          <Line
            type="monotone"
            dataKey="totalReturn"
            stroke="hsl(var(--chart-3))"
            strokeWidth={2}
            strokeDasharray="6 3"
            dot={false}
            name="Total Return"
          />
        )}

      </ComposedChart>
    </ResponsiveContainer>
  );
}
