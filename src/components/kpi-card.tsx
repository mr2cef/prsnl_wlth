import { Card, CardContent } from "@/components/ui/card";
import { gainLossClass } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface Kpi {
  label: string;
  /** Already formatted. */
  value: string;
  /** Colors the value by the sign of this number. */
  gainLoss?: number | null;
}

/** One KPI: small label, large value. */
export function KpiCard({ label, value, gainLoss }: Kpi) {
  return (
    <Card className="py-3">
      <CardContent className="px-4 py-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={cn(
            "mt-0.5 text-2xl font-bold tabular-nums",
            gainLoss === undefined ? "text-foreground" : gainLossClass(gainLoss),
          )}
        >
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

/** A row of KPI cards. */
export function KpiGrid({ kpis, className }: { kpis: Kpi[]; className?: string }) {
  return (
    <div className={cn("grid gap-3", className)}>
      {kpis.map((kpi) => (
        <KpiCard key={kpi.label} {...kpi} />
      ))}
    </div>
  );
}
