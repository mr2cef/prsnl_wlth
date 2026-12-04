"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";

export default function StocksLandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSelect(result: StockSearchResult) {
    router.push(`/stocks/${result.symbol}`);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title="Stocks"
        description="Search a stock to see its price chart, fundamentals and a DCF valuation."
      />
      <div className="max-w-lg">
        <TickerSearchInput value={query} onChange={setQuery} onSelect={handleSelect} mode="BUY" />
      </div>
    </div>
  );
}
