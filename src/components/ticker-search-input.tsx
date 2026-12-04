"use client";

import { useEffect, useMemo, useState } from "react";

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
  placeholder?: string;
}

const SEARCH_DEBOUNCE_MS = 300;
const MAX_LOCAL_RESULTS = 5;

export function TickerSearchInput({
  value,
  onChange,
  onSelect,
  mode,
  sellOptions,
  disabled,
  placeholder = "e.g. AAPL",
}: TickerSearchInputProps) {
  // SELL/DIVIDEND only offer tickers already held; BUY searches Yahoo
  const isLocal = mode !== "BUY";
  const minLength = isLocal ? 1 : 2;
  const query = value.toUpperCase();
  const isActive = value.length >= minLength;

  const [remoteResults, setRemoteResults] = useState<Record<string, StockSearchResult[]>>({});
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const localResults = useMemo(
    () =>
      (sellOptions ?? [])
        .filter((o) => o.symbol.toUpperCase().startsWith(query))
        .slice(0, MAX_LOCAL_RESULTS)
        .map((o): StockSearchResult => ({
          symbol: o.symbol,
          name: `${o.quantity} shares`,
          exchDisp: "",
          exchange: "",
        })),
    [sellOptions, query],
  );

  const needsFetch = !isLocal && isActive && !(query in remoteResults) && failedQuery !== query;

  useEffect(() => {
    if (!needsFetch) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch("/api/stocks/search?q=" + encodeURIComponent(query), { signal: controller.signal })
        .then((r) => r.json())
        .then((data: StockSearchResult[]) =>
          setRemoteResults((prev) => ({ ...prev, [query]: data })),
        )
        .catch(() => {
          if (!controller.signal.aborted) setFailedQuery(query);
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [needsFetch, query]);

  const results = isLocal ? localResults : (remoteResults[query] ?? []);

  return (
    <div className="relative">
      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value.toUpperCase());
          setShowDropdown(true);
        }}
        onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
        disabled={disabled}
        autoComplete="off"
      />
      {showDropdown && isActive && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
          {needsFetch ? (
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
