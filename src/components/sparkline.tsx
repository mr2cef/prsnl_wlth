"use client";

import { Line, LineChart, ResponsiveContainer } from "recharts";

/**
 * Tiny line chart without axes. Neutral by default: it shows shape, not judgement.
 * `colored` paints it as gain or loss by comparing the last value with the first.
 */
export function Sparkline({
  values,
  height = 32,
  colored = false,
}: {
  /** Chronological, oldest first. */
  values: number[];
  height?: number;
  colored?: boolean;
}) {
  if (values.length < 2) return <span className="text-xs text-muted-foreground">N/A</span>;

  const rising = values[values.length - 1] >= values[0];
  const stroke = !colored ? "var(--muted-foreground)" : rising ? "var(--gain)" : "var(--loss)";

  return (
    <ResponsiveContainer width="100%" height={height}>
      {/* No tab stop per table row: a sparkline has nothing to explore by keyboard */}
      <LineChart data={values.map((value) => ({ value }))} accessibilityLayer={false}>
        <Line
          type="monotone"
          dataKey="value"
          stroke={stroke}
          strokeWidth={1.25}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
