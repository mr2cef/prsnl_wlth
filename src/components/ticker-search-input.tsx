"use client";

import { useState, useEffect, useRef } from "react";

import { Input } from "@/components/ui/input";

export interface StockSearchResult {
  symbol: string;
  name: string;
  exchDisp: string;
  exchange: string;
}

interface TickerSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (result: StockSearchResult) => void;
  mode: "BUY" | "SELL" | "DIVIDEND";
  sellOptions?: Array<{ symbol: string; quantity: string }>;
  disabled?: boolean;
}

export function TickerSearchInput({
  value,
  onChange,
  onSelect,
  mode,
  sellOptions,
  disabled,
}: TickerSearchInputProps) {
  const [results, setResults] = useState<StockSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cacheRef = useRef<Map<string, StockSearchResult[]>>(new Map());

  useEffect(() => {
    // Always clear debounce timer at top
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (mode === "SELL" || mode === "DIVIDEND") {
      if (value.length < 1) {
        setResults([]);
        setShowDropdown(false);
        return;
      }
      // SELL/DIVIDEND mode: client-side filtering only, no API call
      const filtered = (sellOptions ?? [])
        .filter((o) => o.symbol.toUpperCase().startsWith(value.toUpperCase()))
        .slice(0, 5)
        .map((o): StockSearchResult => ({
          symbol: o.symbol,
          name: `${o.quantity} shares`,
          exchDisp: "",
          exchange: "",
        }));
      setResults(filtered);
      setShowDropdown(true);
      return;
    }

    // BUY mode: debounced API call with cache
    if (value.length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    const cacheKey = value.toUpperCase();
    if (cacheRef.current.has(cacheKey)) {
      setResults(cacheRef.current.get(cacheKey)!);
      setShowDropdown(true);
      return;
    }

    setIsSearching(true);
    debounceRef.current = setTimeout(() => {
      fetch("/api/stocks/search?q=" + encodeURIComponent(value))
        .then((r) => r.json())
        .then((data: StockSearchResult[]) => {
          cacheRef.current.set(cacheKey, data);
          setResults(data);
          setShowDropdown(true);
          setIsSearching(false);
        })
        .catch(() => {
          setIsSearching(false);
        });
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, mode, sellOptions]);

  return (
    <div className="relative">
      <Input
        placeholder="e.g. AAPL"
        value={value}
        onChange={(e) => {
          onChange(e.target.value.toUpperCase());
          setShowDropdown(true);
        }}
        onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
        disabled={disabled}
        autoComplete="off"
      />
      {showDropdown && value.length >= 1 && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
          {isSearching ? (
            <div className="px-4 py-3 text-sm text-muted-foreground">Searching...</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-muted-foreground">No results found</div>
          ) : (
            <ul>
              {results.map((r) => (
                <li key={r.symbol}>
                  <button
                    type="button"
                    className="w-full px-4 py-3 text-left transition-colors hover:bg-accent/50"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(r);
                      setShowDropdown(false);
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
