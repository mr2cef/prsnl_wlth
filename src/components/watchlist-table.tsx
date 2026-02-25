"use client";

export interface WatchlistRow {
  id: string;
  ticker: string;
  name: string | null;
  tags: Array<{ id: string; name: string }>;
  currentPrice: string | null;   // serialized number string or null
  currency: string | null;
  peRatio: string | null;        // toFixed(2) or null
  dividendYield: string | null;  // toFixed(6) or null — display layer ×100 for %
}

interface WatchlistTableProps {
  rows: WatchlistRow[];
  allTags: Array<{ id: string; name: string }>;
}

export function WatchlistTable({ rows, allTags: _allTags }: WatchlistTableProps) {
  if (rows.length === 0) {
    return (
      <div className="text-muted-foreground">Loading watchlist...</div>
    );
  }
  return (
    <div className="text-muted-foreground">Loading watchlist...</div>
  );
}
