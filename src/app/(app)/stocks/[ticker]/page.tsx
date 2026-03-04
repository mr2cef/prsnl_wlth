import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DcfCalculator } from "@/components/dcf-calculator";
import { StockPriceChart } from "@/components/stock-price-chart";
import { StockFundamentalsCard } from "@/components/stock-fundamentals-card";
import { Badge } from "@/components/ui/badge";
import { TickerSearch } from "@/components/ticker-search";
import { ExpandableText } from "@/components/expandable-text";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/format";
import { computeHoldings } from "@/lib/holdings";
import { StockPositionCard, type DepotPosition } from "@/components/stock-position-card";
import { StockHeaderActions } from "@/components/stock-header-actions";

export default async function StockPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const upper = ticker.toUpperCase();

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  const [
    priceRows,
    fundamentalsRow,
    overrideRow,
    latestPriceRow,
    stockRow,
    watchlistEntry,
    userDepots,
    tickerTransactions,
  ] = await Promise.all([
    prisma.priceCache.findMany({
      where: { ticker: upper, date: { gte: oneYearAgo } },
      orderBy: { date: "asc" },
      select: { date: true, close: true, volume: true, currency: true },
    }),
    prisma.fundamentalsCache.findUnique({ where: { ticker: upper } }),
    prisma.dcfOverride.findUnique({
      where: { userId_ticker: { userId: session.user.id, ticker: upper } },
    }),
    prisma.priceCache.findFirst({
      where: { ticker: upper },
      orderBy: { date: "desc" },
      select: { close: true, currency: true },
    }),
    prisma.stock.findUnique({
      where: { ticker: upper },
      select: { name: true, sector: true, industry: true, currency: true },
    }),
    // Watchlist entry for this user + ticker
    prisma.watchlistEntry.findUnique({
      where: { userId_ticker: { userId: session.user.id, ticker: upper } },
      select: { id: true },
    }),
    // User's depots for buy dialog
    prisma.depot.findMany({
      where: { ownerId: session.user.id },
      select: { id: true, name: true, currency: true },
      orderBy: { name: "asc" },
    }),
    // User's transactions for this ticker across all owned depots
    prisma.transaction.findMany({
      where: {
        ticker: upper,
        depot: { ownerId: session.user.id },
        type: { in: ["BUY", "SELL"] },
      },
      include: { depot: { select: { id: true, name: true, currency: true } } },
      orderBy: { date: "asc" },
    }),
  ]);

  // Serialize price chart data across RSC boundary
  const chartData = priceRows.map((r) => ({
    date: r.date.toISOString().slice(0, 10),
    close: r.close?.toNumber() ?? null,
    volume: r.volume ?? null,
  }));

  // Current price and currency
  const currentPrice = latestPriceRow?.close?.toNumber() ?? null;
  const currency = latestPriceRow?.currency ?? stockRow?.currency ?? null;

  // Daily change: compare last two price points
  let dailyChangeLabel: string | null = null;
  let dailyChangePositive = true;
  if (priceRows.length >= 2) {
    const prev = priceRows[priceRows.length - 2].close?.toNumber();
    const curr = priceRows[priceRows.length - 1].close?.toNumber();
    if (prev != null && curr != null) {
      const absDiff = curr - prev;
      const pctDiff = (absDiff / prev) * 100;
      dailyChangePositive = absDiff >= 0;
      const sign = dailyChangePositive ? "+" : "";
      const formattedAbs = currency
        ? formatCurrency(absDiff, currency)
        : formatNumber(absDiff);
      const formattedPct = formatPercent(pctDiff);
      dailyChangeLabel = `${sign}${formattedAbs} (${formattedPct})`;
    }
  }

  // Fundamentals serialization
  const fundamentalsProps = fundamentalsRow
    ? {
        peRatio: fundamentalsRow.peRatio?.toNumber() ?? null,
        pbRatio: fundamentalsRow.pbRatio?.toNumber() ?? null,
        debtEquity: fundamentalsRow.debtEquity?.toNumber() ?? null,
        evEbitda: fundamentalsRow.evEbitda?.toNumber() ?? null,
        dividendYield: fundamentalsRow.dividendYield?.toNumber() ?? null,
        eps: fundamentalsRow.eps?.toNumber() ?? null,
        revenue: fundamentalsRow.revenue != null ? Number(fundamentalsRow.revenue) : null,
        freeCashFlow: fundamentalsRow.freeCashFlow != null ? Number(fundamentalsRow.freeCashFlow) : null,
        marketCap: fundamentalsRow.marketCap != null ? Number(fundamentalsRow.marketCap) : null,
        fetchedAt: fundamentalsRow.fetchedAt.toISOString(),
      }
    : {
        peRatio: null,
        pbRatio: null,
        debtEquity: null,
        evEbitda: null,
        dividendYield: null,
        eps: null,
        revenue: null,
        freeCashFlow: null,
        marketCap: null,
        fetchedAt: null,
      };

  // DCF props serialization (same pattern as /dcf/[ticker]/page.tsx)
  const apiDefaults = {
    fcf: fundamentalsRow?.freeCashFlow != null ? Number(fundamentalsRow.freeCashFlow) : null,
    sharesOutstanding:
      fundamentalsRow?.sharesOutstanding != null
        ? Number(fundamentalsRow.sharesOutstanding)
        : null,
  };

  const savedOverride = overrideRow
    ? {
        baseFcf: overrideRow.baseFcf?.toNumber() ?? null,
        growthRate1: overrideRow.growthRate1?.toNumber() ?? null,
        growthRate2: overrideRow.growthRate2?.toNumber() ?? null,
        terminalGrowthRate: overrideRow.terminalGrowthRate?.toNumber() ?? null,
        discountRate: overrideRow.discountRate?.toNumber() ?? null,
        stage1Years: overrideRow.stage1Years ?? null,
        stage2Years: overrideRow.stage2Years ?? null,
      }
    : null;

  const description = fundamentalsRow?.description ?? null;

  // Compute position data per depot
  const positions: DepotPosition[] = [];
  if (currentPrice != null && tickerTransactions.length > 0) {
    // Group transactions by depotId
    const byDepot = new Map<string, typeof tickerTransactions>();
    for (const txn of tickerTransactions) {
      const group = byDepot.get(txn.depotId) ?? [];
      group.push(txn);
      byDepot.set(txn.depotId, group);
    }

    for (const [depotId, txns] of byDepot) {
      const depotInfo = txns[0].depot;
      // computeHoldings expects TxnInput-compatible objects
      const holdingsMap = computeHoldings(
        txns.map((t) => ({
          ticker: t.ticker,
          type: t.type,
          quantity: t.quantity,
          price: t.price,
          fees: t.fees,
        }))
      );

      const holding = holdingsMap.get(upper);
      if (!holding || holding.quantity.isZero()) continue; // closed position

      const qty = holding.quantity.toNumber();
      const avgCost = holding.avgCost.toNumber();
      const totalCost = holding.totalCost.toNumber();
      const marketValue = qty * currentPrice;
      const pnl = marketValue - totalCost;
      const pnlPercent = totalCost !== 0 ? (pnl / totalCost) * 100 : 0;

      positions.push({
        depotId,
        depotName: depotInfo.name,
        depotCurrency: depotInfo.currency,
        quantity: qty,
        avgCost,
        totalCost,
        marketValue,
        pnl,
        pnlPercent,
      });
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl mx-auto">
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">{upper}</h1>
            {stockRow?.name && (
              <span className="text-muted-foreground text-base">
                {stockRow.name}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {currentPrice != null && currency && (
              <span className="text-xl font-semibold tabular-nums">
                {formatCurrency(currentPrice, currency)}
              </span>
            )}
            {dailyChangeLabel && (
              <span
                className={`text-sm font-medium tabular-nums ${
                  dailyChangePositive ? "text-emerald-500" : "text-red-500"
                }`}
              >
                {dailyChangeLabel}
              </span>
            )}
          </div>
        </div>

        {/* Ticker search + header actions — right side on desktop */}
        <div className="flex flex-col sm:items-end gap-3">
          <div className="w-full sm:w-64">
            <TickerSearch placeholder="Jump to ticker..." />
          </div>
          <StockHeaderActions
            ticker={upper}
            currentPrice={currentPrice}
            currency={currency}
            initialWatchlistId={watchlistEntry?.id ?? null}
            depots={userDepots.map((d) => ({ id: d.id, name: d.name }))}
          />
        </div>
      </div>

      {/* POSITION CARD (conditional — only if user owns this stock) */}
      {positions.length > 0 && (
        <StockPositionCard positions={positions} currency={currency} />
      )}

      {/* PRICE CHART SECTION */}
      <StockPriceChart ticker={upper} currency={currency} initialData={chartData} />

      {/* COMPANY INFO SECTION */}
      {(description || stockRow?.sector || stockRow?.industry) && (
        <div>
          <h2 className="text-lg font-semibold mb-3">About</h2>
          <div className="rounded-lg border border-border p-4 space-y-3">
            {(stockRow?.sector || stockRow?.industry) && (
              <div className="flex gap-2 flex-wrap">
                {stockRow?.sector && (
                  <Badge variant="secondary">{stockRow.sector}</Badge>
                )}
                {stockRow?.industry && (
                  <Badge variant="secondary">{stockRow.industry}</Badge>
                )}
              </div>
            )}
            {description && (
              <ExpandableText
                text={description}
                maxLength={300}
                className="text-sm text-muted-foreground leading-relaxed"
              />
            )}
          </div>
        </div>
      )}

      {/* FUNDAMENTALS SECTION */}
      <StockFundamentalsCard {...fundamentalsProps} />

      {/* DCF CALCULATOR SECTION */}
      <div>
        <h2 className="text-lg font-semibold mb-3">DCF Valuation</h2>
        <DcfCalculator
          ticker={upper}
          apiDefaults={apiDefaults}
          savedOverride={savedOverride}
          currentPrice={currentPrice}
          currency={currency}
        />
      </div>
    </div>
  );
}
