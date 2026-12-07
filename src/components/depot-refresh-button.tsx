"use client";

import { format } from "date-fns";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { api, ApiError, toastError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

/** The time the server allows the next refresh, from a 429 answer. */
function nextAtOf(err: unknown): Date | null {
  if (!(err instanceof ApiError) || err.status !== 429) return null;
  const details = err.details;
  return typeof details === "object" && details !== null && "nextAt" in details
    ? new Date(String(details.nextAt))
    : null;
}

/** Reloads prices, KPIs and FX rates of a depot now; the server allows it every 15 minutes. */
export function DepotRefreshButton({ depotId }: { depotId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [nextAt, setNextAt] = useState<Date | null>(null);

  // Enable the button again once the waiting time is over
  useEffect(() => {
    if (!nextAt) return;
    const timer = setTimeout(() => setNextAt(null), Math.max(0, nextAt.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [nextAt]);

  async function refresh() {
    setPending(true);
    try {
      const result = await api.depots.refresh(depotId);
      setNextAt(new Date(result.nextAt));
      router.refresh();
      toast.success("Prices and KPIs refreshed");
    } catch (err) {
      const allowedAt = nextAtOf(err);
      if (allowedAt) {
        setNextAt(allowedAt);
        toast.info(`Refreshed recently. Next refresh from ${format(allowedAt, "HH:mm")}.`);
      } else {
        toastError(err, "Could not refresh");
      }
    } finally {
      setPending(false);
    }
  }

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
