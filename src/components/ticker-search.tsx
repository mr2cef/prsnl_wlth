"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";

interface SearchResult {
  symbol: string;
  name: string;
  exchDisp: string;
}

interface TickerSearchProps {
  placeholder?: string;
  className?: string;
}

export function TickerSearch({ placeholder = "Search ticker...", className }: TickerSearchProps) {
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
    setQuery("");
    router.push(`/stocks/${symbol}`);
  }

  return (
    <div className={`relative ${className ?? ""}`}>
      <Input
        placeholder={placeholder}
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
        autoComplete="off"
        className="h-9"
      />
      {showDropdown && query.length >= 2 && (
        <div className="absolute z-50 mt-1 w-full min-w-[200px] rounded-md border border-border bg-popover shadow-md right-0">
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
  );
}
