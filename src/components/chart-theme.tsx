/**
 * Shared Recharts styling, matching docs/design/reference.html → Charts.
 * Tokens are oklch, so use var(--x) directly; hsl(var(--x)) is invalid.
 */
export const CHART_COLORS = {
  value: "var(--chart-1)",
  invested: "var(--muted-foreground)",
  grid: "var(--border)",
  series: [
    "var(--chart-1)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--chart-4)",
    "var(--chart-5)",
  ],
} as const;

/** Props for XAxis/YAxis: no axis line or ticks, small faint labels. */
export const AXIS_PROPS = {
  tickLine: false,
  axisLine: false,
  tick: { fontSize: 11, fill: "var(--faint)" },
} as const;

/** Props for CartesianGrid: horizontal hairlines only. */
export const GRID_PROPS = { vertical: false, stroke: CHART_COLORS.grid } as const;

/** Style for the default Recharts tooltip so it follows the theme. */
export const TOOLTIP_STYLE = {
  contentStyle: {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--popover-foreground)",
    fontSize: 12,
  },
  itemStyle: { color: "var(--popover-foreground)" },
  cursor: { stroke: "var(--border-strong)", strokeWidth: 1 },
} as const;

/** Bordered panel a chart sits in; the chart itself draws no border. */
export function ChartPanel({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border bg-card px-2 pt-4 pb-2">{children}</div>;
}

/** Legend above a chart: a short line per series, dashed where the series is. */
export function ChartLegend({
  items,
}: {
  items: Array<{ label: string; color: string; dashed?: boolean }>;
}) {
  return (
    <div className="mb-2 flex gap-4 px-2 text-xs text-muted-foreground">
      {items.map(({ label, color, dashed }) => (
        <span key={label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="w-3 border-t-2"
            style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }}
          />
          {label}
        </span>
      ))}
    </div>
  );
}
