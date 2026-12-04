"use client";

import { useState } from "react";

import { AddToWatchlistDialog } from "@/components/add-to-watchlist-dialog";
import { WatchlistTable, type WatchlistRow } from "@/components/watchlist-table";

interface WatchlistClientProps {
  initialRows: WatchlistRow[];
  initialAllTags: Array<{ id: string; name: string; color: string | null }>;
  ownedTickers: string[];
}

export function WatchlistClient({
  initialRows,
  initialAllTags,
  ownedTickers,
}: WatchlistClientProps) {
  const [rows, setRows] = useState<WatchlistRow[]>(initialRows);
  const [allTags, setAllTags] = useState(initialAllTags);

  function handleAdded(newRow: WatchlistRow) {
    // sparklineData may be absent from API response for newly-added tickers — default to empty array
    const loadingRow = { ...newRow, kpisLoading: true, sparklineData: newRow.sparklineData ?? [] };
    setRows((prev) => [...prev, loadingRow]);
    startKpiPolling(newRow.ticker, newRow.id);
  }

  function startKpiPolling(ticker: string, entryId: string) {
    let attempts = 0;
    const MAX_ATTEMPTS = 20; // 20 × 500ms = 10s max

    function clearLoading(id: string) {
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, kpisLoading: false } : r)));
    }

    const timer = setInterval(async () => {
      attempts++;
      try {
        const res = await fetch(`/api/stocks/${ticker.toUpperCase()}`);
        if (!res.ok) {
          if (attempts >= MAX_ATTEMPTS) {
            clearInterval(timer);
            clearLoading(entryId);
          }
          return;
        }
        const data = (await res.json()) as {
          quote: { price: number | null; currency: string | null } | null;
          fundamentals: { peRatio: number | null; dividendYield: number | null } | null;
        };

        if (data.quote?.price != null) {
          clearInterval(timer);
          setRows((prev) =>
            prev.map((r) => {
              if (r.id !== entryId) return r;
              return {
                ...r,
                kpisLoading: false,
                currentPrice: String(data.quote!.price),
                currency: data.quote!.currency ?? r.currency,
                peRatio:
                  data.fundamentals?.peRatio != null
                    ? Number(data.fundamentals.peRatio).toFixed(2)
                    : null,
                dividendYield:
                  data.fundamentals?.dividendYield != null
                    ? Number(data.fundamentals.dividendYield).toFixed(6)
                    : null,
              };
            }),
          );
        } else if (attempts >= MAX_ATTEMPTS) {
          clearInterval(timer);
          clearLoading(entryId);
        }
      } catch {
        if (attempts >= MAX_ATTEMPTS) {
          clearInterval(timer);
          clearLoading(entryId);
        }
      }
    }, 500);
  }

  function handleRemoved(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function handleTagsUpdated(
    entryId: string,
    newTags: Array<{ id: string; name: string; color: string | null }>,
  ) {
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
      {rows.length === 0 ? (
        <div className="space-y-4 py-12 text-center">
          <p className="text-muted-foreground">Your watchlist is empty.</p>
          <AddToWatchlistDialog onAdded={handleAdded} />
        </div>
      ) : (
        <WatchlistTable
          rows={rows}
          allTags={allTags}
          ownedTickers={ownedTickers}
          onRemove={handleRemoved}
          onTagsUpdated={handleTagsUpdated}
          onTagCreated={handleTagCreated}
        />
      )}
    </>
  );
}
