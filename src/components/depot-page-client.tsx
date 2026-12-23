"use client";

import { DownloadIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";

import { BulkTransactionForm } from "@/components/bulk-transaction-form";
import { CsvImportDialog } from "@/components/csv-import-dialog";
import { DepotHoldingsSection } from "@/components/depot-holdings-section";
import { DepotPerformanceSection } from "@/components/depot-performance-section";
import type { HoldingRow } from "@/components/holdings-table";
import { SectionHeader } from "@/components/page-header";
import type { HeldStock } from "@/components/ticker-search-input";
import { TransactionHistory, type TransactionRow } from "@/components/transaction-history";
import { Button } from "@/components/ui/button";
import { transactionsToCsv } from "@/lib/csv-import";

interface DepotPageClientProps {
  depotId: string;
  depotName: string;
  depotCurrency: string;
  hasTransactions: boolean;
  holdings: HoldingRow[];
  cashBalance: string | null;
  sellOptions: HeldStock[];
  canWrite: boolean;
  totalMarketValue: string | null;
  hasPriceData: boolean;
  transactions: TransactionRow[];
  fxUnavailable: boolean;
  fxTimestamp: string | null;
  hasForeignCurrencies: boolean;
  /** Holdings left out of the total (no current price or FX rate). */
  excludedTickers: string[];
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
  excludedTickers,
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
        excludedTickers={excludedTickers}
      />

      {/* Transaction history section */}
      <div className="space-y-2">
        <SectionHeader
          title="Transaction history"
          actions={
            <div className="flex items-center gap-2">
              {canWrite && (
                <div className="hidden items-center gap-2 sm:flex">
                  <BulkTransactionForm depotId={depotId} onSubmitted={handleMutation} />
                  <CsvImportDialog depotId={depotId} onImported={handleMutation} />
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => downloadCsv(transactions, depotName)}
              >
                <DownloadIcon className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
          }
        />
        <TransactionHistory
          transactions={transactions}
          depotId={depotId}
          sellOptions={sellOptions}
          canWrite={canWrite}
          onMutation={handleMutation}
        />
      </div>
    </>
  );
}

/** Saves the transactions as `<depot>-transactions-<today>.csv`. */
function downloadCsv(transactions: TransactionRow[], depotName: string) {
  const today = new Date().toISOString().split("T")[0];
  const safeName = depotName.replace(/[^a-zA-Z0-9-_]/g, "-").toLowerCase();
  const blob = new Blob([transactionsToCsv(transactions)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}-transactions-${today}.csv`;
  // Some browsers only follow a link that is in the document, and need the URL a moment longer
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
