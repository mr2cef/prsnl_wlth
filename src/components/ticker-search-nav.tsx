"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { TickerSearchInput, type StockSearchResult } from "@/components/ticker-search-input";

interface TickerSearchNavProps {
  placeholder?: string;
  className?: string;
}

export function TickerSearchNav({
  placeholder = "Jump to ticker...",
  className,
}: TickerSearchNavProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    <div className={className}>
      <TickerSearchInput
        value={query}
        onChange={setQuery}
        onSelect={(result: StockSearchResult) => {
          setQuery("");
          router.push(`/stocks/${result.symbol}`);
        }}
        mode="BUY"
        placeholder={placeholder}
      />
    </div>
  );
}
