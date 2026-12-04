"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { AddTransactionDialog } from "@/components/add-transaction-dialog";
import { HoldingsTable, type HoldingRow } from "@/components/holdings-table";
import { SectionHeader } from "@/components/page-header";
import { api, pollUntil } from "@/lib/api-client";

interface DepotHoldingsSectionProps {
  holdings: HoldingRow[];
  cashBalance: string | null;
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
  // Refreshing until the server sends new holdings (a new array after router.refresh())
  const [staleHoldings, setStaleHoldings] = useState<HoldingRow[] | null>(null);
  const isRefreshing = staleHoldings === holdings;

  // Fundamentals are cached in the background after a purchase; refresh once they are in
  async function refreshWhenFundamentalsArrive(ticker: string) {
    const data = await pollUntil(
      () => api.stocks.get(ticker),
      (d) => d.fundamentals?.peRatio != null || d.fundamentals?.pbRatio != null,
    );
    if (data) router.refresh();
  }

  function handleTransactionAdded(ticker?: string) {
    setStaleHoldings(holdings);
    if (onMutation) {
      onMutation();
    } else {
      router.refresh();
    }
    if (ticker) {
      void refreshWhenFundamentalsArrive(ticker);
    }
  }

  return (
    <div className="space-y-2">
      <SectionHeader
        title="Holdings"
        actions={
          canWrite && (
            <AddTransactionDialog
              depotId={depotId}
              sellOptions={sellOptions}
              onAdded={handleTransactionAdded}
            />
          )
        }
      />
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
