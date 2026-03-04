"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart2 } from "lucide-react";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";

export default function StocksLandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSelect(result: StockSearchResult) {
    router.push(`/stocks/${result.symbol}`);
  }

  return (
    <div className="p-4 md:p-6">
      <div className="max-w-lg mx-auto mt-12 md:mt-24">
        <div className="flex flex-col items-center gap-4 mb-8">
          <div className="h-12 w-12 rounded-lg bg-accent flex items-center justify-center">
            <BarChart2 className="h-6 w-6 text-accent-foreground" />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">Stock Analysis</h1>
          <p className="text-muted-foreground text-center">
            Search for any stock to view price chart, fundamentals, and DCF analysis.
          </p>
        </div>

        <TickerSearchInput
          value={query}
          onChange={setQuery}
          onSelect={handleSelect}
          mode="BUY"
        />
      </div>
    </div>
  );
}
