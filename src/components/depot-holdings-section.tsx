"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import { HoldingsTable, type HoldingRow } from "@/components/holdings-table";

interface DepotHoldingsSectionProps {
  holdings: HoldingRow[];
  cashBalance: string;
  depotCurrency: string;
  depotId: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  canWrite: boolean;
  totalMarketValue: string | null;
  hasPriceData: boolean;
  onMutation?: () => void;
  fxUnavailable?: boolean;
  fxTimestamp?: string | null;
  hasForeignCurrencies?: boolean;
}

export function DepotHoldingsSection({
  holdings,
  cashBalance,
  depotCurrency,
  depotId,
  sellOptions,
  canWrite,
  totalMarketValue,
  hasPriceData,
  onMutation,
  fxUnavailable,
  fxTimestamp,
  hasForeignCurrencies,
}: DepotHoldingsSectionProps) {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  // Track previous holdings reference to detect RSC re-render completing
  const prevHoldingsRef = useRef(holdings);

  useEffect(() => {
    // When holdings prop changes (new reference from RSC re-render after router.refresh()),
    // the fresh data has arrived — clear the loading state.
    if (holdings !== prevHoldingsRef.current) {
      prevHoldingsRef.current = holdings;
      setIsRefreshing(false);
    }
  }, [holdings]);

  // FIX-01: Poll for KPI data after adding a new stock transaction.
  // After warmTickerCache writes fundamentals to DB, router.refresh() picks them up.
  function startKpiPolling(ticker: string) {
    let attempts = 0;
    const MAX_ATTEMPTS = 20; // 20 x 500ms = 10s max

    const timer = setInterval(async () => {
      attempts++;
      if (attempts >= MAX_ATTEMPTS) {
        clearInterval(timer);
        return;
      }
      try {
        const res = await fetch(`/api/stocks/${ticker.toUpperCase()}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          fundamentals?: { peRatio: number | null; pbRatio: number | null } | null;
        };
        if (data.fundamentals?.peRatio != null || data.fundamentals?.pbRatio != null) {
          clearInterval(timer);
          router.refresh(); // Re-render RSC now that fundamentals are in DB
        }
      } catch {
        /* ignore network errors during polling */
      }
    }, 500);
  }

  function handleTransactionAdded(ticker?: string) {
    setIsRefreshing(true);
    if (onMutation) {
      onMutation();
    } else {
      router.refresh();
    }
    // If a ticker was provided (new BUY/SELL), poll for KPIs
    if (ticker) {
      startKpiPolling(ticker);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Holdings</h2>
        {canWrite && (
          <AddTransactionDialog
            depotId={depotId}
            sellOptions={sellOptions}
            onAdded={handleTransactionAdded}
          />
        )}
      </div>
      <HoldingsTable
        holdings={holdings}
        cashBalance={cashBalance}
        depotCurrency={depotCurrency}
        isLoading={isRefreshing}
        fxUnavailable={fxUnavailable}
        fxTimestamp={fxTimestamp}
        hasForeignCurrencies={hasForeignCurrencies}
      />
      {totalMarketValue !== null && (
        <div className="flex justify-end pt-1 text-sm text-muted-foreground">
          <span>
            Total:{" "}
            <span className="font-medium text-foreground tabular-nums">
              {totalMarketValue} {depotCurrency}
            </span>
          </span>
          {!hasPriceData && holdings.length > 0 && (
            <span className="ml-2 text-xs">(cash only — stock prices unavailable)</span>
          )}
        </div>
      )}
    </div>
  );
}
