import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function DepotSettingsLoading() {
  return (
    <div className="w-full max-w-lg space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Depot settings" description={<Skeleton className="h-4 w-32" />} />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
