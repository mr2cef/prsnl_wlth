"use client";

import { useState } from "react";
import { Eye, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AddTransactionDialog } from "@/components/add-transaction-dialog";

interface StockHeaderActionsProps {
  ticker: string;
  currentPrice: number | null;
  currency: string | null;
  initialWatchlistId: string | null; // null = not watching
  depots: Array<{ id: string; name: string }>; // user's depots for buy dialog
}

export function StockHeaderActions({
  ticker,
  currentPrice,
  currency: _currency,
  initialWatchlistId,
  depots,
}: StockHeaderActionsProps) {
  const [watchlistId, setWatchlistId] = useState(initialWatchlistId);
  const [watchlistLoading, setWatchlistLoading] = useState(false);
  const [selectedDepotId, setSelectedDepotId] = useState<string>(
    depots.length === 1 ? depots[0].id : ""
  );
  const [buyDialogOpen, setBuyDialogOpen] = useState(false);
  const [pendingBuy, setPendingBuy] = useState(false);

  async function toggleWatchlist() {
    if (watchlistLoading) return;
    setWatchlistLoading(true);

    try {
      if (watchlistId) {
        // Remove from watchlist
        const res = await fetch(`/api/watchlist/entries/${watchlistId}`, {
          method: "DELETE",
        });
        if (res.ok || res.status === 204) {
          setWatchlistId(null);
        }
      } else {
        // Add to watchlist
        const res = await fetch("/api/watchlist/entries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticker }),
        });
        if (res.ok) {
          const data = await res.json();
          setWatchlistId(data.id);
        }
      }
    } finally {
      setWatchlistLoading(false);
    }
  }

  function handleBuyClick() {
    if (depots.length === 0) return;
    if (depots.length === 1) {
      setBuyDialogOpen(true);
    } else {
      // Show depot selector — set pendingBuy to show the select
      setPendingBuy(true);
    }
  }

  function handleDepotSelect(depotId: string) {
    setSelectedDepotId(depotId);
    setPendingBuy(false);
    setBuyDialogOpen(true);
  }

  const activeBuyDepotId = selectedDepotId || (depots[0]?.id ?? "");

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Watchlist toggle */}
      {watchlistId ? (
        <Badge
          variant="secondary"
          className="cursor-pointer flex items-center gap-1 px-3 py-1 text-sm hover:bg-muted-foreground/20 transition-colors"
          onClick={toggleWatchlist}
          aria-disabled={watchlistLoading}
        >
          <Eye className="h-3 w-3" />
          Watching
        </Badge>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={toggleWatchlist}
          disabled={watchlistLoading}
        >
          <Eye className="h-4 w-4 mr-1.5" />
          Add to Watchlist
        </Button>
      )}

      {/* Buy button — only show if user has depots */}
      {depots.length > 0 && !pendingBuy && (
        <Button size="sm" onClick={handleBuyClick}>
          <ShoppingCart className="h-4 w-4 mr-1.5" />
          Buy
        </Button>
      )}

      {/* Depot selector (shown when user has multiple depots and clicked Buy) */}
      {pendingBuy && depots.length > 1 && (
        <div className="flex items-center gap-2">
          <Select onValueChange={handleDepotSelect}>
            <SelectTrigger className="h-9 w-44 text-sm">
              <SelectValue placeholder="Select depot..." />
            </SelectTrigger>
            <SelectContent>
              {depots.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPendingBuy(false)}
          >
            Cancel
          </Button>
        </div>
      )}

      {/* Buy dialog — hidden trigger; dialog content renders in portal */}
      {activeBuyDepotId && (
        <div className="hidden">
          <AddTransactionDialog
            depotId={activeBuyDepotId}
            sellOptions={[]}
            open={buyDialogOpen}
            onOpenChange={(v) => {
              setBuyDialogOpen(v);
              // Reset depot selection when dialog closes in multi-depot flow
              if (!v && depots.length > 1) {
                setSelectedDepotId("");
              }
            }}
            initialValues={{
              type: "BUY",
              ticker,
              price: currentPrice != null ? String(currentPrice) : "",
              currency: _currency ?? "USD",
              date: new Date().toISOString().split("T")[0],
            }}
            mode="add"
          />
        </div>
      )}
    </div>
  );
}
