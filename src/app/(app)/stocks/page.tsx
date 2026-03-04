"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { BarChart2 } from "lucide-react";

interface SearchResult {
  symbol: string;
  name: string;
  exchDisp: string;
}

export default function StocksLandingPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleChange(value: string) {
    const upper = value.toUpperCase();
    setQuery(upper);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (upper.length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    setIsSearching(true);
    const timer = setTimeout(() => {
      fetch("/api/stocks/search?q=" + encodeURIComponent(upper))
        .then((r) => r.json())
        .then((data: SearchResult[]) => {
          setResults(data);
          setShowDropdown(true);
          setIsSearching(false);
        })
        .catch(() => setIsSearching(false));
    }, 300);
    debounceRef.current = timer;
  }

  function handleSelect(symbol: string) {
    setShowDropdown(false);
    router.push(`/stocks/${symbol}`);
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

        <div className="relative">
          <Input
            placeholder="Search by ticker or company name..."
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
            autoComplete="off"
            autoFocus
            className="h-12 text-base"
          />
          {showDropdown && query.length >= 2 && (
            <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
              {isSearching ? (
                <div className="px-4 py-3 text-sm text-muted-foreground">
                  Searching...
                </div>
              ) : results.length === 0 ? (
                <div className="px-4 py-3 text-sm text-muted-foreground">
                  No results found
                </div>
              ) : (
                <ul>
                  {results.map((r) => (
                    <li key={r.symbol}>
                      <button
                        type="button"
                        className="w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelect(r.symbol);
                        }}
                      >
                        <span className="text-sm font-medium text-foreground">
                          {r.symbol} — {r.name}
                          {r.exchDisp ? ` (${r.exchDisp})` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
