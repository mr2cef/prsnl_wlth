import { Skeleton } from "@/components/ui/skeleton";

/** Table while loading: a head line and `rows` lines. */
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border border-b border-border">
      {Array.from({ length: rows + 1 }, (_, i) => (
        <div key={i} className="flex h-10 items-center justify-between gap-4 px-2">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-1/5" />
        </div>
      ))}
    </div>
  );
}

/** Grid of depot cards while loading. */
export function DepotGridSkeleton({ cardClassName }: { cardClassName: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className={cardClassName} />
      ))}
    </div>
  );
}
