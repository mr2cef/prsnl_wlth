import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Settings, Globe, Lock } from "lucide-react";
import { computeHoldings, computeCashBalance } from "@/lib/holdings";
import { getCachedQuoteSWR } from "@/lib/stock/service";
import { getCachedFxRate } from "@/lib/stock/fx-service";
import { getOldestFxTimestamp } from "@/lib/stock/fx-cache";
import { convertAmount } from "@/lib/fx";
import { Prisma } from "@/generated/prisma/client";
import { DepotPageClient } from "@/components/depot-page-client";

export default async function DepotPage({
  params,
}: {
  params: Promise<{ id: string }>; // Next.js 16: params is a Promise
}) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const depot = await prisma.depot.findFirst({
    where: {
      id,
      OR: [
        { ownerId: session.user.id },
        { isPublic: true },
        { shares: { some: { userId: session.user.id } } }, // Shared private depots
      ],
    },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  if (!depot) {
    notFound();
  }

  const isOwner = depot.ownerId === session.user.id;

  // Fetch transactions sorted ASC (required for correct WACB replay order)
  const transactions = await prisma.transaction.findMany({
    where: { depotId: id },
    orderBy: { date: "asc" },
  });

  // Compute holdings via WACB replay (pure function, no I/O)
  const holdingsMap = computeHoldings(transactions);
  const tickers = Array.from(holdingsMap.keys());

  // Compute cash balance from all 5 transaction types (pure function, no I/O)
  // Serialize to string before RSC boundary — Decimal objects cannot cross RSC boundary
  const cashBalance = computeCashBalance(transactions).toFixed(2);

  // Sum dividends received per ticker for total return calculation
  const dividendsByTicker = new Map<string, Prisma.Decimal>();
  for (const txn of transactions) {
    if (txn.type === 'DIVIDEND' && txn.ticker != null) {
      const prev = dividendsByTicker.get(txn.ticker) ?? new Prisma.Decimal(0);
      dividendsByTicker.set(txn.ticker, prev.plus(txn.price));
    }
  }

  // Fetch current quotes in parallel for all held tickers
  const quotes = await Promise.all(tickers.map((t) => getCachedQuoteSWR(t)));
  const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

  // Batch-fetch fundamentals for all held tickers in one SQL query (never getCachedFundamentals per ticker)
  const fundamentalsRows = await prisma.fundamentalsCache.findMany({
    where: { ticker: { in: tickers } },
    select: {
      ticker: true,
      peRatio: true,
      pbRatio: true,
      dividendYield: true,
      debtEquity: true,
      evEbitda: true,
    },
  });
  const fundamentalsMap = new Map(
    fundamentalsRows.map((row) => [row.ticker, row])
  );

  // Batch-fetch 30-day price history for sparklines
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const priceHistoryRows = await prisma.priceCache.findMany({
    where: {
      ticker: { in: tickers },
      date: { gte: thirtyDaysAgo },
    },
    select: { ticker: true, close: true },  // omit date — only close needed client-side
    orderBy: { date: "asc" },               // chronological for left-to-right sparkline
  });

  // Group by ticker; .toNumber() REQUIRED — Prisma Decimal cannot cross RSC boundary
  const sparklineMap = new Map<string, Array<{ close: number }>>();
  for (const row of priceHistoryRows) {
    if (row.close == null) continue;
    const arr = sparklineMap.get(row.ticker) ?? [];
    arr.push({ close: row.close.toNumber() });
    sparklineMap.set(row.ticker, arr);
  }

  // Serialize holdings for RSC boundary — Decimal objects cannot cross RSC boundary
  const holdingsDisplayBase = Array.from(holdingsMap.values()).map((h) => {
    const quote = quoteMap.get(h.ticker);
    const currentPriceDecimal =
      quote?.price != null ? new Prisma.Decimal(quote.price) : null;
    const dividendsReceived = dividendsByTicker.get(h.ticker) ?? new Prisma.Decimal(0);
    // Total P&L = unrealized capital gain + dividends received
    const capitalGain =
      currentPriceDecimal && !h.avgCost.isZero()
        ? currentPriceDecimal.minus(h.avgCost).times(h.quantity)
        : null;
    const totalPnl = capitalGain != null
      ? capitalGain.plus(dividendsReceived)
      : null;
    const totalReturnPct = totalPnl && !h.totalCost.isZero()
      ? totalPnl.dividedBy(h.totalCost).times(100)
      : null;
    const fundamentals = fundamentalsMap.get(h.ticker) ?? null;
    const holdingCurrency = quote?.currency ?? "N/A";
    return {
      ticker: h.ticker,
      quantity: h.quantity.toFixed(6),
      avgCost: h.avgCost.toFixed(4),
      totalCost: h.totalCost.toFixed(2),
      currentPrice: currentPriceDecimal?.toFixed(4) ?? null,
      unrealizedPnl: totalPnl?.toFixed(2) ?? null,
      unrealizedPnlPct: totalReturnPct?.toFixed(2) ?? null,
      currency: holdingCurrency,
      dividendsReceived: dividendsReceived.toFixed(2),
      totalReturnPct: totalReturnPct?.toFixed(2) ?? null,
      // KPI fields — serialize Decimal? to string|null; null = no data (show N/A in UI)
      // Decision [03-03]: Decimal objects cannot cross RSC boundary — must call .toFixed()
      peRatio: fundamentals?.peRatio?.toFixed(2) ?? null,
      pbRatio: fundamentals?.pbRatio?.toFixed(2) ?? null,
      dividendYield: fundamentals?.dividendYield?.toFixed(6) ?? null,  // 6 decimals: 0.023456; display layer ×100 for %
      debtEquity: fundamentals?.debtEquity?.toFixed(2) ?? null,
      evEbitda: fundamentals?.evEbitda?.toFixed(2) ?? null,
      sparklineData: sparklineMap.get(h.ticker) ?? [],  // empty array = no history
    };
  });

  // ── FX rate batch-fetching ──
  // Collect unique foreign currencies (those that differ from depot base currency)
  const stockCurrencies = [...new Set(
    holdingsDisplayBase
      .map(h => h.currency)
      .filter(c => c !== 'N/A' && c !== depot.currency)
  )];

  // Batch fetch all needed FX rates in parallel
  const fxRates = new Map<string, number | null>();
  fxRates.set(depot.currency, 1); // identity rate for same currency

  await Promise.all(
    stockCurrencies.map(async (stockCurrency) => {
      const rate = await getCachedFxRate(stockCurrency, depot.currency);
      fxRates.set(stockCurrency, rate);
    })
  );

  // Determine FX availability for banner display
  const fxUnavailable = stockCurrencies.length > 0 &&
    stockCurrencies.some(c => fxRates.get(c) === null);

  // Get oldest FX timestamp for "FX rates as of HH:MM" display
  const fxTimestamp = stockCurrencies.length > 0
    ? await getOldestFxTimestamp(
        stockCurrencies.map(c => ({ from: c, to: depot.currency }))
      )
    : null;
  const fxTimestampStr = fxTimestamp
    ? fxTimestamp.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : null;

  // Extend holdings with FX-converted fields
  const holdingsDisplay = holdingsDisplayBase.map(h => {
    const holdingCurrency = h.currency;
    // FX conversion — only market value and P&L amount get converted
    const marketValue = h.currentPrice !== null
      ? parseFloat(h.currentPrice) * parseFloat(h.quantity)
      : null;
    const convertedMv = marketValue !== null
      ? convertAmount(marketValue, holdingCurrency, depot.currency, fxRates)
      : null;
    const convertedPnlAmt = h.unrealizedPnl !== null
      ? convertAmount(parseFloat(h.unrealizedPnl), holdingCurrency, depot.currency, fxRates)
      : null;

    return {
      ...h,
      convertedMarketValue: convertedMv?.toFixed(2) ?? null,
      convertedPnl: convertedPnlAmt?.toFixed(2) ?? null,
      depotCurrency: depot.currency,
      fxRate: fxRates.get(holdingCurrency) ?? null,
    };
  });

  // Derive sellOptions for SELL/DIVIDEND mode ticker search in AddTransactionDialog
  const sellOptions = Array.from(holdingsMap.values()).map((h) => ({
    symbol: h.ticker,
    quantity: h.quantity.toFixed(6),
  }));

  // Serialize transaction rows for RSC boundary (most recent first for display)
  const transactionRows = [...transactions].reverse().map((t) => ({
    id: t.id,
    ticker: t.ticker ?? null,                    // null for CASH_IN/CASH_OUT/DIVIDEND
    type: t.type,
    date: t.date.toISOString(),
    quantity: t.quantity?.toString() ?? null,    // null for CASH_IN/CASH_OUT/DIVIDEND
    price: t.price.toString(),                   // always present
    fees: t.fees.toString(),
    currency: t.currency,
    notes: t.notes,
  }));

  // Write access check: owner already known; also check for write-share
  const writeShare = await prisma.depotShare.findFirst({
    where: { depotId: id, userId: session.user.id, accessLevel: "write" },
    select: { id: true },
  });
  const canWriteShare = writeShare !== null;

  // Compute total market value = FX-converted stock values + cash balance (already in depot currency)
  const stockMarketValue = holdingsDisplay.reduce((sum, h) => {
    if (h.currentPrice !== null) {
      const mv = parseFloat(h.currentPrice) * parseFloat(h.quantity);
      const rate = fxRates.get(h.currency);
      const converted = (rate != null && rate !== undefined) ? mv * rate : mv;
      return sum + converted;
    }
    return sum;
  }, 0);
  const hasPriceData = holdingsDisplay.some((h) => h.currentPrice !== null);
  const totalMarketValue =
    hasPriceData || parseFloat(cashBalance) !== 0
      ? (stockMarketValue + parseFloat(cashBalance)).toFixed(2)
      : null;

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6 max-w-7xl mx-auto">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">{depot.name}</h1>
            <Badge
              variant={depot.isPublic ? "outline" : "secondary"}
              className="flex items-center gap-1"
            >
              {depot.isPublic ? (
                <>
                  <Globe className="h-3 w-3" /> Public
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" /> Private
                </>
              )}
            </Badge>
          </div>
          {!isOwner && depot.owner.name && (
            <p className="text-sm text-muted-foreground mt-1">
              by {depot.owner.name}
            </p>
          )}
          {depot.description && (
            <p className="text-muted-foreground mt-2">{depot.description}</p>
          )}
        </div>

        {isOwner && (
          <Button asChild variant="outline" size="sm">
            <Link href={`/depots/${id}/settings`}>
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Link>
          </Button>
        )}
      </div>

      <DepotPageClient
        depotId={id}
        depotName={depot.name}
        depotCurrency={depot.currency}
        hasTransactions={transactions.length > 0}
        holdings={holdingsDisplay}
        cashBalance={cashBalance}
        sellOptions={sellOptions}
        canWrite={isOwner || canWriteShare}
        totalMarketValue={totalMarketValue}
        hasPriceData={hasPriceData}
        transactions={transactionRows}
        fxUnavailable={fxUnavailable}
        fxTimestamp={fxTimestampStr}
        hasForeignCurrencies={stockCurrencies.length > 0}
      />
    </div>
  );
}
