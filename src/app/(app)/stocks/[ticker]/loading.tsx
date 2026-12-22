import { SectionHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";

export default function StockLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-6 w-32" />
      </div>
      <Skeleton className="h-[400px] w-full" />
      <div>
        <SectionHeader title="Fundamentals" className="mb-3" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}
