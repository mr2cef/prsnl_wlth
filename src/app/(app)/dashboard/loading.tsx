import { KpiGridSkeleton } from "@/components/kpi-card";
import { GroupLabel, PageHeader } from "@/components/page-header";
import { DepotGridSkeleton } from "@/components/page-skeletons";
import { PORTFOLIO_KPI_COLUMNS, PORTFOLIO_KPI_LABELS } from "@/components/portfolio-kpi-cards";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Welcome back" description="Here is an overview of your depots" />
      <section>
        <GroupLabel className="mb-3">Depot summary</GroupLabel>
        <KpiGridSkeleton labels={PORTFOLIO_KPI_LABELS} className={PORTFOLIO_KPI_COLUMNS} />
        <Skeleton className="mt-4 h-[260px] w-full" />
      </section>
      <section>
        <GroupLabel className="mb-3">My depots</GroupLabel>
        <DepotGridSkeleton cardClassName="h-36" />
      </section>
    </div>
  );
}
