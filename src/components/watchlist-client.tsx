"use client";

import { useState } from "react";

import { AddToWatchlistDialog } from "@/components/add-to-watchlist-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { WatchlistTable, type WatchlistRow } from "@/components/watchlist-table";
import { api, pollUntil } from "@/lib/api-client";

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
    void startKpiPolling(newRow.ticker, newRow.id);
  }

  async function startKpiPolling(ticker: string, entryId: string) {
    // The quote is cached in the background after adding; wait for it
    const data = await pollUntil(
      () => api.stocks.get(ticker),
      (d) => d.quote?.price != null,
    );
    const quote = data?.quote;
    const fundamentals = data?.fundamentals;
    setRows((prev) =>
      prev.map((r) =>
        r.id !== entryId
          ? r
          : quote?.price != null
            ? {
                ...r,
                kpisLoading: false,
                currentPrice: String(quote.price),
                currency: quote.currency ?? r.currency,
                peRatio: fundamentals?.peRatio?.toFixed(2) ?? null,
                dividendYield: fundamentals?.dividendYield?.toFixed(6) ?? null,
              }
            : { ...r, kpisLoading: false },
      ),
    );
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
      <PageHeader title="Watchlist" actions={<AddToWatchlistDialog onAdded={handleAdded} />} />
      {rows.length === 0 ? (
        <EmptyState
          title="Your watchlist is empty"
          description="Add a stock to follow its price, valuation and dividends."
          action={<AddToWatchlistDialog onAdded={handleAdded} />}
        />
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
