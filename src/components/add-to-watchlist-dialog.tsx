"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { FormError } from "@/components/form-message";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { WatchlistRow } from "@/components/watchlist-table";
import { api, ApiError } from "@/lib/api-client";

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
    try {
      const entry = await api.watchlist.add(selectedStock.symbol);
      setOpen(false);
      setSearchValue("");
      setSelectedStock(null);
      onAdded({
        ...entry,
        tags: [],
        currentPrice: null,
        peRatio: null,
        dividendYield: null,
        sparklineData: [], // newly-added ticker has no history yet
      });
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? `${selectedStock.symbol} is already in your watchlist.`
          : "Failed to add stock. Please try again.",
      );
    } finally {
      setLoading(false);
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
          <Plus className="mr-2 h-4 w-4" />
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
          <Button className="w-full" onClick={handleAdd} disabled={!selectedStock || loading}>
            {loading ? "Adding..." : "Add to Watchlist"}
          </Button>
          <FormError message={error} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
