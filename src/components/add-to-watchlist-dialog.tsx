"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";
import type { WatchlistRow } from "@/components/watchlist-table";

interface AddToWatchlistDialogProps {
  onAdded: (row: WatchlistRow) => void;
}

export function AddToWatchlistDialog({ onAdded }: AddToWatchlistDialogProps) {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [selectedStock, setSelectedStock] = useState<StockSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd() {
    if (!selectedStock) return;
    setLoading(true);
    setError(null);
    const res = await fetch("/api/watchlist/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticker: selectedStock.symbol }),
    });
    setLoading(false);
    if (res.ok) {
      const data = await res.json() as { id: string; ticker: string; name: string | null; currency: string | null };
      setOpen(false);
      setSearchValue("");
      setSelectedStock(null);
      onAdded({
        id: data.id,
        ticker: data.ticker,
        name: data.name,
        tags: [],
        currentPrice: null,
        currency: data.currency,
        peRatio: null,
        dividendYield: null,
        sparklineData: [],  // newly-added ticker has no history yet
      });
    } else if (res.status === 409) {
      setError(`${selectedStock.symbol} is already in your watchlist.`);
    } else {
      setError("Failed to add stock. Please try again.");
    }
  }

  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen);
    if (!isOpen) {
      setSearchValue("");
      setSelectedStock(null);
      setError(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Stock
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to Watchlist</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <TickerSearchInput
            mode="BUY"
            value={searchValue}
            onChange={setSearchValue}
            onSelect={(r) => {
              setSelectedStock(r);
              setSearchValue(r.symbol);
              setError(null);
            }}
          />
          {selectedStock && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Selected:</span>
              <Badge variant="secondary">
                {selectedStock.symbol} — {selectedStock.name}
              </Badge>
            </div>
          )}
          <Button
            className="w-full"
            onClick={handleAdd}
            disabled={!selectedStock || loading}
          >
            {loading ? "Adding..." : "Add to Watchlist"}
          </Button>
          {error && (
            <p className="text-destructive text-sm">{error}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
