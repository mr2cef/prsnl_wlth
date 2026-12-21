"use client";

import { format } from "date-fns";
import { RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { api } from "@/lib/api-client";
import { useLimitedRefresh } from "@/lib/use-limited-refresh";
import { cn } from "@/lib/utils";

/** Reloads prices, KPIs and FX rates of a depot now; the server allows it every 15 minutes per user. */
export function DepotRefreshButton({ depotId }: { depotId: string }) {
  const { refresh, pending, nextAt } = useLimitedRefresh(() => api.depots.refresh(depotId), {
    success: "Prices and KPIs refreshed",
    failure: "Could not refresh",
  });

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={refresh}
      disabled={pending || nextAt !== null}
      title={nextAt ? `Next refresh from ${format(nextAt, "HH:mm")}` : "Reload prices and KPIs"}
    >
      <RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} />
      {pending ? "Refreshing..." : "Refresh"}
    </Button>
  );
}
