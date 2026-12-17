"use client";

import { Plus } from "lucide-react";
import { startTransition, useActionState, useState } from "react";

import { FormError } from "@/components/form-message";
import { Tag } from "@/components/tag";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { WatchlistRow } from "@/components/watchlist-table";
import { api, ApiError, errorMessage } from "@/lib/api-client";

interface AddToWatchlistDialogProps {
  onAdded: (row: WatchlistRow) => void;
}

export function AddToWatchlistDialog({ onAdded }: AddToWatchlistDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          Add stock
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add to Watchlist</DialogTitle>
        </DialogHeader>
        {/* Inside the content, so closing the dialog resets the form */}
        <AddStockForm
          onAdded={(row) => {
            setOpen(false);
            onAdded(row);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function AddStockForm({ onAdded }: AddToWatchlistDialogProps) {
  const [searchValue, setSearchValue] = useState("");
  const [selected, setSelected] = useState<StockSearchResult | null>(null);
  const [failed, add, pending] = useActionState<
    { symbol: string; error: string } | null,
    StockSearchResult
  >(async (_prev, stock) => {
    try {
      const entry = await api.watchlist.add(stock.symbol);
      onAdded({
        ...entry,
        tags: [],
        currentPrice: null,
        peRatio: null,
        dividendYield: null,
        sparklineData: [], // newly-added ticker has no history yet
      });
      return null;
    } catch (err) {
      const error =
        err instanceof ApiError && err.status === 409
          ? `${stock.symbol} is already in your watchlist.`
          : errorMessage(err, "Failed to add stock");
      return { symbol: stock.symbol, error };
    }
  }, null);

  return (
    <div className="space-y-4 pt-2">
      <TickerSearchInput
        mode="BUY"
        value={searchValue}
        onChange={setSearchValue}
        onSelect={(r) => {
          setSelected(r);
          setSearchValue(r.symbol);
        }}
      />
      {selected && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Selected:</span>
          <Tag>
            {selected.symbol} — {selected.name}
          </Tag>
        </div>
      )}
      <Button
        className="w-full"
        onClick={() => selected && startTransition(() => add(selected))}
        disabled={!selected || pending}
      >
        {pending ? "Adding..." : "Add to Watchlist"}
      </Button>
      {/* The error belongs to the stock it was for; picking another one hides it */}
      <FormError message={failed?.symbol === selected?.symbol ? failed?.error : null} />
    </div>
  );
}
