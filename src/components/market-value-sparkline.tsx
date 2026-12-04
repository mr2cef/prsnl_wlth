"use client";

import { LineChart, Line, ResponsiveContainer } from "recharts";

import type { ChartPoint } from "@/lib/performance";

interface MarketValueSparklineProps {
  data: ChartPoint[]; // chronological, oldest first; empty array = no history
}

export function MarketValueSparkline({ data }: MarketValueSparklineProps) {
  if (data.length === 0) return null;

  const first = data[0].totalDepotValue;
  const last = data[data.length - 1].totalDepotValue;
  const isUp = last >= first;
  const strokeColor = isUp ? "rgb(34, 197, 94)" : "rgb(239, 68, 68)"; // green-500 / red-500

  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={data}>
        <Line
          type="monotone"
          dataKey="totalDepotValue"
          stroke={strokeColor}
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
