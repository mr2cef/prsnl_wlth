import { Skeleton } from "@/components/ui/skeleton";
import { gainLossClass } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface Kpi {
  label: string;
  /** Already formatted. */
  value: string;
  /** Colors the value by the sign of this number. */
  gainLoss?: number | null;
  /** Warning below the value, e.g. that the sum leaves out holdings. */
  note?: string;
  /** Neutral addition below the value, e.g. the same return per year. */
  hint?: string;
  /** What the number means, shown when pointing at the label. */
  help?: string;
}

function CellFrame({
  label,
  help,
  children,
}: {
  label: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-r border-b border-border px-4 py-3">
      <p className="text-xs text-muted-foreground">
        {help ? (
          <abbr title={help} className="cursor-help decoration-dotted underline-offset-2">
            {label}
          </abbr>
        ) : (
          label
        )}
      </p>
      {children}
    </div>
  );
}

/** One KPI cell: small label, large value. Only used inside KpiGrid. */
function KpiCell({ label, value, gainLoss, note, hint, help }: Kpi) {
  return (
    <CellFrame label={label} help={help}>
      <p
        className={cn(
          "mt-1 text-2xl font-medium tracking-tight tabular-nums",
          gainLoss === undefined ? "text-foreground" : gainLossClass(gainLoss),
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{hint}</p>}
      {note && <p className="mt-0.5 text-xs text-warn">{note}</p>}
    </CellFrame>
  );
}

/**
 * KPIs as one bordered strip with hairline dividers, not one card per number.
 * `className` sets the columns, e.g. "grid-cols-2 lg:grid-cols-4".
 */
export function KpiGrid({ kpis, className }: { kpis: Kpi[]; className?: string }) {
  return (
    <Strip className={className}>
      {kpis.map((kpi) => (
        <KpiCell key={kpi.label} {...kpi} />
      ))}
    </Strip>
  );
}

/** KpiGrid while loading: the real labels, skeleton bars for the values. */
export function KpiGridSkeleton({ labels, className }: { labels: string[]; className?: string }) {
  return (
    <Strip className={className}>
      {labels.map((label) => (
        <CellFrame key={label} label={label}>
          <Skeleton className="mt-2 mb-1 h-6 w-3/4" />
        </CellFrame>
      ))}
    </Strip>
  );
}

function Strip({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      {/* Cells draw their right and bottom border; the -1px margin hides those on the outer edge. */}
      <div className={cn("-mr-px -mb-px grid", className)}>{children}</div>
    </div>
  );
}
