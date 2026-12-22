import { PageHeader } from "@/components/page-header";
import { DepotGridSkeleton } from "@/components/page-skeletons";

export default function DepotsLoading() {
  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title="Depots"
        description="Your depots, public depots, and depots shared with you"
      />
      <DepotGridSkeleton cardClassName="h-20" />
    </div>
  );
}
