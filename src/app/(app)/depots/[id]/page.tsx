import { format } from "date-fns";
import { Settings } from "lucide-react";
import { notFound } from "next/navigation";

import { AppLink } from "@/components/app-link";
import { DepotVisibility } from "@/components/depot-card";
import { DepotPageClient } from "@/components/depot-page-client";
import { DepotRefreshButton } from "@/components/depot-refresh-button";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { findDepotForUser } from "@/lib/depot-access";
import { loadDepotValuation } from "@/lib/depot-valuation";
import { requireUser } from "@/lib/session";
import { getOldestFxTimestamp } from "@/lib/stock/fx-rate";
import { loadStockRows } from "@/lib/stock/stock-rows";
import { toHoldingDto } from "@/lib/valuation";

export default async function DepotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();

  const depot = await findDepotForUser(id, user.id, "read", {
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  if (!depot) {
    notFound();
  }

  const isOwner = depot.ownerId === user.id;

  const { transactions, valuation } = await loadDepotValuation(depot);
  const tickers = valuation.holdings.map((h) => h.ticker);

  const [stockRow, fxTimestamp, canWrite] = await Promise.all([
    loadStockRows(tickers),
    valuation.foreignCurrencies.length > 0
      ? getOldestFxTimestamp(
          valuation.foreignCurrencies.map((c) => ({ from: c, to: depot.currency })),
        )
      : null,
    isOwner || findDepotForUser(id, user.id, "write").then((d) => d !== null),
  ]);

  const holdingRows = valuation.holdings.map((h) => ({
    ...toHoldingDto(h),
    ...stockRow(h.ticker),
  }));

  const sellOptions = valuation.holdings.map((h) => ({
    symbol: h.ticker,
    quantity: h.quantity.toFixed(6),
    currency: h.costCurrency,
  }));

  // Most recent first
  const transactionRows = [...transactions].reverse().map((t) => ({
    id: t.id,
    ticker: t.ticker,
    type: t.type,
    date: t.date.toISOString(),
    quantity: t.quantity?.toString() ?? null,
    price: t.price.toString(),
    fees: t.fees.toString(),
    currency: t.currency,
    notes: t.notes,
  }));

  const hasPriceData = valuation.holdings.some((h) => h.price !== null);
  const totalMarketValue =
    hasPriceData || !valuation.cash.isZero() ? valuation.totalValue.toFixed(2) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {depot.name}
            <DepotVisibility isPublic={depot.isPublic} isShared={!isOwner && !depot.isPublic} />
          </span>
        }
        description={
          (!isOwner && depot.owner.name) || depot.description ? (
            <>
              {!isOwner && depot.owner.name && <>by {depot.owner.name}</>}
              {!isOwner && depot.owner.name && depot.description && " · "}
              {depot.description}
            </>
          ) : undefined
        }
        actions={
          <div className="flex gap-2">
            <DepotRefreshButton depotId={id} />
            {isOwner && (
              <Button asChild variant="outline" size="sm">
                <AppLink href={`/depots/${id}/settings`}>
                  <Settings className="h-4 w-4" />
                  Settings
                </AppLink>
              </Button>
            )}
          </div>
        }
      />

      <DepotPageClient
        depotId={id}
        depotName={depot.name}
        depotCurrency={depot.currency}
        hasTransactions={transactions.length > 0}
        holdings={holdingRows}
        cashBalance={valuation.cash.toFixed(2)}
        sellOptions={sellOptions}
        canWrite={canWrite}
        totalMarketValue={totalMarketValue}
        hasPriceData={hasPriceData}
        transactions={transactionRows}
        fxUnavailable={valuation.missingFxRates}
        fxTimestamp={fxTimestamp ? format(fxTimestamp, "HH:mm") : null}
        hasForeignCurrencies={valuation.foreignCurrencies.length > 0}
        excludedTickers={valuation.excludedTickers}
      />
    </div>
  );
}
