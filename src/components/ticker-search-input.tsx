"use client";

import { useMemo, useState } from "react";

import { SearchDropdown } from "@/components/search-dropdown";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api-client";
import { SEARCH_DEBOUNCE_MS, useLoad } from "@/lib/use-load";

export interface StockSearchResult {
  symbol: string;
  name: string;
  exchDisp: string;
  /** Known for held stocks: the currency they were bought in. */
  currency?: string | null;
}

export interface HeldStock {
  symbol: string;
  quantity: string;
  /** Null after purchases in several currencies. */
  currency: string | null;
}

interface TickerSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (result: StockSearchResult) => void;
  mode: "BUY" | "SELL" | "DIVIDEND";
  sellOptions?: HeldStock[];
  disabled?: boolean;
  placeholder?: string;
}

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
          currency: o.currency,
        })),
    [sellOptions, query],
  );

  const remote = useLoad(
    !isLocal && isActive ? query : null,
    (q, signal) => api.stocks.search(q, signal),
    SEARCH_DEBOUNCE_MS,
  );

  const results = isLocal ? localResults : (remote.data ?? []);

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
        <SearchDropdown
          searching={remote.loading}
          error={remote.error ? errorMessage(remote.error, "Search failed") : undefined}
          results={results}
          emptyText="No results found"
          itemKey={(r) => r.symbol}
          onSelect={(r) => {
            onSelect(r);
            setShowDropdown(false);
          }}
        >
          {(r) => (
            <span className="text-sm font-medium text-foreground">
              {r.symbol} — {r.name}
              {r.exchDisp ? ` (${r.exchDisp})` : ""}
            </span>
          )}
        </SearchDropdown>
      )}
    </div>
  );
}
