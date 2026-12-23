import { PageHeader } from "@/components/page-header";
import { TableSkeleton } from "@/components/page-skeletons";

export default function AdminBackupsLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader title="Backups" />
      <TableSkeleton />
    </div>
  );
}
