"use client";

import { LineChart, Line, ResponsiveContainer } from "recharts";

export interface SparklinePoint {
  close: number;
}

interface PriceSparklineProps {
  data: SparklinePoint[];  // chronological, oldest first; empty array = no history
}

export function PriceSparkline({ data }: PriceSparklineProps) {
  if (data.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  const first = data[0].close;
  const last = data[data.length - 1].close;
  const isUp = last >= first;
  const strokeColor = isUp ? "rgb(34, 197, 94)" : "rgb(239, 68, 68)"; // green-500 / red-500

  return (
    <ResponsiveContainer width="100%" height={32}>
      <LineChart data={data}>
        <Line
          type="monotone"
          dataKey="close"
          stroke={strokeColor}
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
