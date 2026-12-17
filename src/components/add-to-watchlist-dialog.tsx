"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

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
import { api, ApiError } from "@/lib/api-client";
import { useAction } from "@/lib/use-action";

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
  // The stock last tried: an error belongs to it, picking another one hides it
  const [tried, setTried] = useState<string | null>(null);
  const add = useAction(async (stock: StockSearchResult) => {
    const entry = await api.watchlist.add(stock.symbol).catch((err: unknown) => {
      if (err instanceof ApiError && err.status === 409) return null;
      throw err;
    });
    if (!entry) return { error: `${stock.symbol} is already in your watchlist.` };
    onAdded({
      ...entry,
      tags: [],
      currentPrice: null,
      peRatio: null,
      dividendYield: null,
      sparklineData: [], // newly-added ticker has no history yet
    });
  }, "Failed to add stock");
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
        onClick={() => {
          if (!selected) return;
          setTried(selected.symbol);
          add.run(selected);
        }}
        disabled={!selected || add.pending}
      >
        {add.pending ? "Adding..." : "Add to Watchlist"}
      </Button>
      <FormError message={tried === selected?.symbol ? add.error : null} />
    </div>
  );
}
