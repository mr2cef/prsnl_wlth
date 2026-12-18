"use client";

import { format, parseISO } from "date-fns";
import { useMemo } from "react";
import {
  ComposedChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { AXIS_PROPS, CHART_COLORS, GRID_PROPS, TOOLTIP_STYLE } from "@/components/chart-theme";
import {
  formatAmount,
  formatCompact,
  formatNumber,
  formatPercent,
  gainLossClass,
  formatDate,
} from "@/lib/format";
import type { ChartPoint } from "@/lib/performance-timeline";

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

function TooltipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function CustomTooltip({ active, payload, hasCash }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0].payload;
  const gainLoss = point.totalDepotValue - point.investedCapital;
  const gainLossPct = point.investedCapital > 0 ? (gainLoss / point.investedCapital) * 100 : null;

  return (
    <div className="min-w-48 rounded-md border bg-popover px-3 py-2 text-xs tabular-nums shadow-md">
      <p className="mb-1.5 font-medium">{formatDate(point.date)}</p>
      <dl className="space-y-0.5">
        <TooltipRow label="Market value">{formatNumber(point.totalDepotValue)}</TooltipRow>
        <TooltipRow label="Stocks">{formatNumber(point.stockHoldings)}</TooltipRow>
        {hasCash && <TooltipRow label="Cash">{formatNumber(point.cashBalance)}</TooltipRow>}
        <TooltipRow label="Invested">{formatNumber(point.investedCapital)}</TooltipRow>
        <TooltipRow label="Gain / loss">
          <span className={gainLossClass(gainLoss)}>
            {formatAmount(gainLoss, null, { signed: true })} ({formatPercent(gainLossPct)})
          </span>
        </TooltipRow>
      </dl>
    </div>
  );
}

export function DepotPerformanceChart({ data }: DepotPerformanceChartProps) {
  // Y-axis fits the data range; a fixed 0 baseline would flatten meaningful movements
  const yDomain = useMemo<[number, number]>(() => {
    if (data.length === 0) return [0, 1];
    const yMax = Math.max(
      ...data.map((p) => p.totalDepotValue),
      ...data.map((p) => p.investedCapital),
    );
    const yMin = Math.min(...data.map((p) => Math.min(p.investedCapital, p.totalDepotValue)));
    const range = yMax - yMin || 1;
    const padding = range * 0.1;
    return [Math.max(0, yMin - padding), yMax + padding * 0.5];
  }, [data]);

  // Hooks must run before any early return (rules of hooks)
  if (data.length === 0) return null;

  const hasCash = data.some((p) => p.cashBalance > 0);

  return (
    <ResponsiveContainer width="100%" height={350}>
      <ComposedChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
        <CartesianGrid {...GRID_PROPS} />

        <XAxis
          dataKey="date"
          tickFormatter={(d: string) => format(parseISO(d), "MMM yy")}
          {...AXIS_PROPS}
          minTickGap={40}
        />
        <YAxis
          domain={yDomain}
          tickFormatter={(v: number) => formatCompact(v, 0)}
          {...AXIS_PROPS}
          width={55}
        />

        <Tooltip content={<CustomTooltip hasCash={hasCash} />} cursor={TOOLTIP_STYLE.cursor} />

        <Line
          type="stepAfter"
          dataKey="investedCapital"
          stroke={CHART_COLORS.invested}
          strokeWidth={1}
          strokeDasharray="4 3"
          dot={false}
          isAnimationActive={false}
          name="Invested"
        />

        <Line
          type="monotone"
          dataKey="totalDepotValue"
          stroke={CHART_COLORS.value}
          strokeWidth={1.75}
          dot={false}
          isAnimationActive={false}
          name="Market value"
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
