"use client";

import { BarChart2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";

export default function StocksLandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSelect(result: StockSearchResult) {
    router.push(`/stocks/${result.symbol}`);
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mx-auto mt-12 max-w-lg md:mt-24">
        <div className="mb-8 flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent">
            <BarChart2 className="h-6 w-6 text-accent-foreground" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Stock Analysis</h1>
          <p className="text-center text-muted-foreground">
            Search for any stock to view price chart, fundamentals, and DCF analysis.
          </p>
        </div>

        <TickerSearchInput value={query} onChange={setQuery} onSelect={handleSelect} mode="BUY" />
      </div>
    </div>
  );
}
