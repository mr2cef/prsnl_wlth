"use client";

import { useRouter } from "next/navigation";
import { AddToWatchlistDialog } from "@/components/add-to-watchlist-dialog";

export function WatchlistActions() {
  const router = useRouter();
  return <AddToWatchlistDialog onAdded={() => router.refresh()} />;
}
