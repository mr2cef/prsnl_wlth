"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HoldingsTable, type HoldingRow } from "@/components/holdings-table";
import { AddTransactionDialog } from "@/components/add-transaction-dialog";

interface DepotHoldingsSectionProps {
  holdings: HoldingRow[];
  cashBalance: string;
  depotCurrency: string;
  depotId: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  canWrite: boolean;
  totalMarketValue: string | null;
  hasPriceData: boolean;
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

  function handleAdded() {
    setIsRefreshing(true);
    router.refresh();
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">Holdings</h2>
        {canWrite && (
          <AddTransactionDialog
            depotId={depotId}
            sellOptions={sellOptions}
            onAdded={handleAdded}
          />
        )}
      </div>
      <HoldingsTable
        holdings={holdings}
        cashBalance={cashBalance}
        depotCurrency={depotCurrency}
        isLoading={isRefreshing}
      />
      {totalMarketValue !== null && (
        <div className="flex justify-end text-sm text-muted-foreground pt-1">
          <span>
            Total:{" "}
            <span className="font-medium text-foreground">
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
