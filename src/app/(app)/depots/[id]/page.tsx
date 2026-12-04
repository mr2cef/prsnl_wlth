import { format } from "date-fns";
import { Settings } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DepotVisibility } from "@/components/depot-card";
import { DepotPageClient } from "@/components/depot-page-client";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { findDepotForUser } from "@/lib/depot-access";
import { loadDepotValuation } from "@/lib/depot-valuation";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getOldestFxTimestamp } from "@/lib/stock/fx-cache";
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

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [fundamentalsRows, priceHistoryRows, fxTimestamp, canWrite] = await Promise.all([
    prisma.fundamentalsCache.findMany({
      where: { ticker: { in: tickers } },
      select: {
        ticker: true,
        peRatio: true,
        pbRatio: true,
        dividendYield: true,
        debtEquity: true,
        evEbitda: true,
      },
    }),
    // 30-day closes for the sparklines, oldest first
    prisma.priceCache.findMany({
      where: { ticker: { in: tickers }, date: { gte: thirtyDaysAgo } },
      select: { ticker: true, close: true },
      orderBy: { date: "asc" },
    }),
    valuation.foreignCurrencies.length > 0
      ? getOldestFxTimestamp(
          valuation.foreignCurrencies.map((c) => ({ from: c, to: depot.currency })),
        )
      : null,
    isOwner || findDepotForUser(id, user.id, "write").then((d) => d !== null),
  ]);
  const fundamentalsMap = new Map(fundamentalsRows.map((row) => [row.ticker, row]));

  const sparklineMap = new Map<string, Array<{ close: number }>>();
  for (const row of priceHistoryRows) {
    if (row.close == null) continue;
    const points = sparklineMap.get(row.ticker) ?? [];
    points.push({ close: row.close.toNumber() });
    sparklineMap.set(row.ticker, points);
  }

  const holdingRows = valuation.holdings.map((h) => {
    const fundamentals = fundamentalsMap.get(h.ticker);
    return {
      ...toHoldingDto(h),
      peRatio: fundamentals?.peRatio?.toFixed(2) ?? null,
      pbRatio: fundamentals?.pbRatio?.toFixed(2) ?? null,
      // Fraction (0.023456); the table shows it as a percentage
      dividendYield: fundamentals?.dividendYield?.toFixed(6) ?? null,
      debtEquity: fundamentals?.debtEquity?.toFixed(2) ?? null,
      evEbitda: fundamentals?.evEbitda?.toFixed(2) ?? null,
      sparklineData: sparklineMap.get(h.ticker) ?? [],
    };
  });

  const sellOptions = valuation.holdings.map((h) => ({
    symbol: h.ticker,
    quantity: h.quantity.toFixed(6),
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
    hasPriceData || !valuation.cash?.isZero() ? (valuation.totalValue?.toFixed(2) ?? null) : null;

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
          isOwner && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/depots/${id}/settings`}>
                <Settings className="h-4 w-4" />
                Settings
              </Link>
            </Button>
          )
        }
      />

      <DepotPageClient
        depotId={id}
        depotName={depot.name}
        depotCurrency={depot.currency}
        hasTransactions={transactions.length > 0}
        holdings={holdingRows}
        cashBalance={valuation.cash?.toFixed(2) ?? null}
        sellOptions={sellOptions}
        canWrite={canWrite}
        totalMarketValue={totalMarketValue}
        hasPriceData={hasPriceData}
        transactions={transactionRows}
        fxUnavailable={valuation.missingFxRates}
        fxTimestamp={fxTimestamp ? format(fxTimestamp, "HH:mm") : null}
        hasForeignCurrencies={valuation.foreignCurrencies.length > 0}
      />
    </div>
  );
}
