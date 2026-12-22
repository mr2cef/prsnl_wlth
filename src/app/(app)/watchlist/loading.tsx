import { PageHeader } from "@/components/page-header";
import { TableSkeleton } from "@/components/page-skeletons";

export default function WatchlistLoading() {
  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Watchlist" />
      <TableSkeleton />
    </div>
  );
}
