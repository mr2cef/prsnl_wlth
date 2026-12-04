"use client";

import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts";

import { CHART_COLORS, TOOLTIP_STYLE } from "@/components/chart-theme";
import { formatNumber } from "@/lib/format";

export interface AllocationEntry {
  name: string; // depot name
  value: number; // market value (absolute — recharts computes percentage from total)
}

interface PortfolioAllocationChartProps {
  data: AllocationEntry[];
}

export function PortfolioAllocationChart({ data }: PortfolioAllocationChartProps) {
  // One depot is always 100%; the chart only says something from two on.
  if (data.filter((d) => d.value > 0).length < 2) return null;

  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={65}
          outerRadius={100}
          paddingAngle={1}
          stroke="var(--background)"
          label={({ name, percent }: { name: string; percent: number }) =>
            `${name} ${(percent * 100).toFixed(0)}%`
          }
          labelLine={false}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={CHART_COLORS.series[i % CHART_COLORS.series.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(value: number) => formatNumber(value)} {...TOOLTIP_STYLE} />
        <Legend iconType="square" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
