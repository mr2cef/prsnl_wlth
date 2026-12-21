"use client";

import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ApiError, toastError } from "@/lib/api-client";

/** How long until the server allows the next refresh, from a 429 answer. */
function retryAfterOf(err: unknown): number | null {
  if (!(err instanceof ApiError) || err.status !== 429) return null;
  const details = err.details;
  return typeof details === "object" && details !== null && "retryAfterMs" in details
    ? Number(details.retryAfterMs)
    : null;
}

// A duration from the server, counted on the client clock, so clock skew does not matter
const after = (ms: number) => new Date(Date.now() + ms);

/**
 * A manual refresh the server allows only every so often (`claimRefresh()`): `run` returns
 * the server's `retryAfterMs`. Until then `nextAt` is set and the trigger should be disabled;
 * a 429 shows when the next refresh is allowed instead of an error.
 */
export function useLimitedRefresh(
  run: () => Promise<{ retryAfterMs: number }>,
  messages: { success: string; failure: string },
) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [nextAt, setNextAt] = useState<Date | null>(null);

  // Enable the trigger again once the waiting time is over
  useEffect(() => {
    if (!nextAt) return;
    const timer = setTimeout(() => setNextAt(null), Math.max(0, nextAt.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, [nextAt]);

  async function refresh() {
    setPending(true);
    try {
      const result = await run();
      setNextAt(after(result.retryAfterMs));
      router.refresh();
      toast.success(messages.success);
    } catch (err) {
      const retryAfterMs = retryAfterOf(err);
      if (retryAfterMs != null) {
        const allowedAt = after(retryAfterMs);
        setNextAt(allowedAt);
        toast.info(`Refreshed recently. Next refresh from ${format(allowedAt, "HH:mm")}.`);
      } else {
        toastError(err, messages.failure);
      }
    } finally {
      setPending(false);
    }
  }

  return { refresh, pending, nextAt };
}
