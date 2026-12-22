import { ChartPanel } from "@/components/chart-theme";
import { DEPOT_KPI_COLUMNS, DEPOT_KPI_LABELS } from "@/components/depot-kpi-cards";
import { KpiGridSkeleton } from "@/components/kpi-card";
import { PageHeader, SectionHeader } from "@/components/page-header";
import { TableSkeleton } from "@/components/page-skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function DepotLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title={<Skeleton className="h-7 w-48" />} />
      <SectionHeader title="Performance" />
      <KpiGridSkeleton labels={DEPOT_KPI_LABELS} className={DEPOT_KPI_COLUMNS} />
      <ChartPanel>
        <Skeleton className="h-[350px] w-full" />
      </ChartPanel>
      <SectionHeader title="Holdings" />
      <TableSkeleton />
    </div>
  );
}
