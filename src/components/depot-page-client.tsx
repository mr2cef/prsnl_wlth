"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { DepotPerformanceSection } from "@/components/depot-performance-section";
import { DepotHoldingsSection } from "@/components/depot-holdings-section";
import { TransactionHistory, type TransactionRow } from "@/components/transaction-history";
import { BulkTransactionForm } from "@/components/bulk-transaction-form";
import { CsvImportDialog } from "@/components/csv-import-dialog";
import type { HoldingRow } from "@/components/holdings-table";

interface DepotPageClientProps {
  depotId: string;
  depotName: string;
  depotCurrency: string;
  hasTransactions: boolean;
  holdings: HoldingRow[];
  cashBalance: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  canWrite: boolean;
  totalMarketValue: string | null;
  hasPriceData: boolean;
  transactions: TransactionRow[];
  fxUnavailable: boolean;
  fxTimestamp: string | null;
  hasForeignCurrencies: boolean;
}

export function DepotPageClient({
  depotId,
  depotName,
  depotCurrency,
  hasTransactions,
  holdings,
  cashBalance,
  sellOptions,
  canWrite,
  totalMarketValue,
  hasPriceData,
  transactions,
  fxUnavailable,
  fxTimestamp,
  hasForeignCurrencies,
}: DepotPageClientProps) {
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);

  const handleMutation = useCallback(() => {
    setRefreshKey((k) => k + 1);
    router.refresh();
  }, [router]);

  return (
    <>
      {/* Performance section */}
      <DepotPerformanceSection
        depotId={depotId}
        depotCurrency={depotCurrency}
        hasTransactions={hasTransactions}
        refreshKey={refreshKey}
      />

      {/* Holdings section */}
      <DepotHoldingsSection
        holdings={holdings}
        cashBalance={cashBalance}
        depotCurrency={depotCurrency}
        depotId={depotId}
        sellOptions={sellOptions}
        canWrite={canWrite}
        totalMarketValue={totalMarketValue}
        hasPriceData={hasPriceData}
        onMutation={handleMutation}
        fxUnavailable={fxUnavailable}
        fxTimestamp={fxTimestamp}
        hasForeignCurrencies={hasForeignCurrencies}
      />

      {/* Transaction history section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Transaction History
          </h2>
          {canWrite && (
            <div className="hidden sm:flex items-center gap-3">
              <BulkTransactionForm depotId={depotId} onSubmitted={handleMutation} />
              <CsvImportDialog depotId={depotId} onImported={handleMutation} />
            </div>
          )}
        </div>
        <TransactionHistory
          transactions={transactions}
          depotId={depotId}
          depotName={depotName}
          sellOptions={sellOptions}
          onMutation={handleMutation}
        />
      </div>
    </>
  );
}
