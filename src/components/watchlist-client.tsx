"use client";

import { useState } from "react";
import { WatchlistTable, type WatchlistRow } from "@/components/watchlist-table";
import { AddToWatchlistDialog } from "@/components/add-to-watchlist-dialog";

interface WatchlistClientProps {
  initialRows: WatchlistRow[];
  initialAllTags: Array<{ id: string; name: string; color: string | null }>;
}

export function WatchlistClient({ initialRows, initialAllTags }: WatchlistClientProps) {
  const [rows, setRows] = useState<WatchlistRow[]>(initialRows);
  const [allTags, setAllTags] = useState(initialAllTags);

  function handleAdded(newRow: WatchlistRow) {
    setRows((prev) => [...prev, newRow]);
  }

  function handleRemoved(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function handleTagsUpdated(entryId: string, newTags: Array<{ id: string; name: string; color: string | null }>) {
    setRows((prev) => prev.map((r) => (r.id === entryId ? { ...r, tags: newTags } : r)));
  }

  function handleTagCreated(tag: { id: string; name: string; color: string | null }) {
    setAllTags((prev) => {
      if (prev.some((t) => t.id === tag.id)) return prev;
      return [...prev, tag].sort((a, b) => a.name.localeCompare(b.name));
    });
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Watchlist</h1>
        <AddToWatchlistDialog onAdded={handleAdded} />
      </div>
      <WatchlistTable
        rows={rows}
        allTags={allTags}
        onRemove={handleRemoved}
        onTagsUpdated={handleTagsUpdated}
        onTagCreated={handleTagCreated}
      />
    </>
  );
}
