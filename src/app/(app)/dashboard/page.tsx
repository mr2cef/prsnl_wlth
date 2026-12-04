import { Plus } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { DepotCard } from "@/components/depot-card";
import { PortfolioAllocationChart } from "@/components/portfolio-allocation-chart";
import type { AllocationEntry } from "@/components/portfolio-allocation-chart";
import type { CurrencyGroupSummary } from "@/components/portfolio-kpi-cards";
import { PortfolioKpiCards } from "@/components/portfolio-kpi-cards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { convertAmount } from "@/lib/fx";
import { computeHoldings, computeCashBalance } from "@/lib/holdings";
import { computePerformanceTimeline } from "@/lib/performance";
import { prisma } from "@/lib/prisma";
import { getCachedFxRate } from "@/lib/stock/fx-service";
import { getCachedQuoteSWR } from "@/lib/stock/service";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const myDepots = await prisma.depot.findMany({
    where: { ownerId: session.user.id },
    orderBy: { createdAt: "desc" },
    // REMOVED: take: 6 — portfolio totals need ALL owned depots
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  // Compute 30-day performance timeline for each owned depot in parallel
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const depotTimelines = await Promise.all(
    myDepots.map(async (depot) => {
      const txns = await prisma.transaction.findMany({
        where: { depotId: depot.id },
        orderBy: { date: "asc" },
        select: {
          ticker: true,
          type: true,
          date: true,
          quantity: true,
          price: true,
          fees: true,
          fxRate: true,
        },
      });
      const chartPoints = await computePerformanceTimeline(txns, depot.currency, thirtyDaysAgo);
      const lastPoint = chartPoints.length > 0 ? chartPoints[chartPoints.length - 1] : null;
      return {
        depotId: depot.id,
        depotName: depot.name,
        currency: depot.currency,
        lastPoint,
        chartPoints,
      };
    }),
  );

  // Compute FX-converted totals per depot (for KPI cards and donut chart)
  const depotFxTotals = await Promise.all(
    myDepots.map(async (depot) => {
      const txns = await prisma.transaction.findMany({
        where: { depotId: depot.id },
        orderBy: { date: "asc" },
      });

      // Compute holdings and cash
      const holdingsMap = computeHoldings(txns);
      const cashBalance = computeCashBalance(txns).toNumber();
      const tickers = Array.from(holdingsMap.keys());

      // Fetch current quotes
      const quotes = await Promise.all(tickers.map((t) => getCachedQuoteSWR(t)));
      const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

      // Collect unique foreign currencies
      const stockCurrencies = [
        ...new Set(
          tickers
            .map((t) => quoteMap.get(t)?.currency)
            .filter((c): c is string => c != null && c !== "N/A" && c !== depot.currency),
        ),
      ];

      // Batch fetch FX rates
      const fxRates = new Map<string, number | null>();
      fxRates.set(depot.currency, 1);
      await Promise.all(
        stockCurrencies.map(async (c) => {
          const rate = await getCachedFxRate(c, depot.currency);
          fxRates.set(c, rate);
        }),
      );

      // Compute FX-converted total market value and invested capital
      let totalMarketValue = cashBalance; // cash already in depot base currency
      let totalInvested = 0;

      for (const [ticker, holding] of holdingsMap) {
        const quote = quoteMap.get(ticker);
        const stockCurrency = quote?.currency ?? "N/A";
        const price = quote?.price ?? null;

        // Market value: convert stock value to depot currency
        if (price !== null) {
          const nativeMv = price * holding.quantity.toNumber();
          const convertedMv = convertAmount(nativeMv, stockCurrency, depot.currency, fxRates);
          totalMarketValue += convertedMv ?? nativeMv; // fallback to native if no rate
        }

        // Invested capital: totalCost is in native currency, convert to depot currency
        const nativeCost = holding.totalCost.toNumber();
        const convertedCost = convertAmount(nativeCost, stockCurrency, depot.currency, fxRates);
        totalInvested += convertedCost ?? nativeCost;
      }

      return {
        depotId: depot.id,
        depotName: depot.name,
        currency: depot.currency,
        totalMarketValue,
        totalInvested,
      };
    }),
  );

  // Aggregate FX-converted totals by currency group
  const fxByCurrencyMap = new Map<string, typeof depotFxTotals>();
  for (const dt of depotFxTotals) {
    const group = fxByCurrencyMap.get(dt.currency) ?? [];
    group.push(dt);
    fxByCurrencyMap.set(dt.currency, group);
  }

  const currencyGroups: CurrencyGroupSummary[] = Array.from(fxByCurrencyMap.entries()).map(
    ([currency, summaries]) => {
      const totalMarketValue = summaries.reduce((sum, d) => sum + d.totalMarketValue, 0);
      const totalInvested = summaries.reduce((sum, d) => sum + d.totalInvested, 0);
      const pnl = totalMarketValue - totalInvested;
      const pnlPct = totalInvested > 0 ? (pnl / totalInvested) * 100 : 0;
      return { currency, totalMarketValue, totalInvested, pnl, pnlPct };
    },
  );

  // Build allocation entries per currency group (using FX-converted values)
  const allocationsByCurrency = new Map<string, AllocationEntry[]>();
  for (const [currency, summaries] of fxByCurrencyMap.entries()) {
    const entries: AllocationEntry[] = summaries.map((s) => ({
      name: s.depotName,
      value: s.totalMarketValue,
    }));
    allocationsByCurrency.set(currency, entries);
  }

  // Build per-depot lookup for DepotCard props (FX-converted market value + sparklines from timeline)
  const depotSummaryMap = new Map(
    depotTimelines.map((dt) => {
      const fxTotal = depotFxTotals.find((f) => f.depotId === dt.depotId);
      return [
        dt.depotId,
        {
          marketValue: fxTotal?.totalMarketValue ?? dt.lastPoint?.totalDepotValue ?? null,
          pnlPct:
            fxTotal && fxTotal.totalInvested > 0
              ? ((fxTotal.totalMarketValue - fxTotal.totalInvested) / fxTotal.totalInvested) * 100
              : dt.lastPoint && dt.lastPoint.investedCapital > 0
                ? ((dt.lastPoint.totalDepotValue - dt.lastPoint.investedCapital) /
                    dt.lastPoint.investedCapital) *
                  100
                : null,
          sparklineData: dt.chartPoints,
        },
      ];
    }),
  );

  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Welcome back{session.user.name ? `, ${session.user.name}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">Here is an overview of your depots</p>
      </div>

      {/* Portfolio Summary — only shown when user has depots */}
      {currencyGroups.length > 0 && (
        <section>
          <h2 className="mb-3 text-sm font-medium tracking-wide text-muted-foreground uppercase">
            Portfolio Summary
          </h2>
          <div className="space-y-6">
            {currencyGroups.map((group) => (
              <div key={group.currency}>
                {currencyGroups.length > 1 && (
                  <p className="mb-2 text-xs text-muted-foreground">{group.currency} Portfolio</p>
                )}
                <PortfolioKpiCards group={group} />
                {/* Allocation donut chart — one per currency group */}
                {allocationsByCurrency.get(group.currency) && (
                  <div className="mt-4">
                    <PortfolioAllocationChart data={allocationsByCurrency.get(group.currency)!} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            My Depots
          </h2>
          <Button asChild size="sm" variant="outline">
            <Link href="/depots/new">
              <Plus className="mr-1 h-3 w-3" />
              New
            </Link>
          </Button>
        </div>

        {myDepots.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myDepots.map((depot) => {
              const summary = depotSummaryMap.get(depot.id);
              return (
                <DepotCard
                  key={depot.id}
                  id={depot.id}
                  name={depot.name}
                  description={depot.description}
                  isPublic={depot.isPublic}
                  currency={depot.currency}
                  ownerName={depot.owner.name}
                  isOwner={true}
                  transactionCount={depot._count.transactions}
                  marketValue={summary?.marketValue ?? null}
                  pnlPct={summary?.pnlPct ?? null}
                  sparklineData={summary?.sparklineData ?? []}
                />
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="py-8 text-center">
              <p className="mb-4 text-muted-foreground">No depots yet. Create your first one.</p>
              <Button asChild>
                <Link href="/depots/new">Create Depot</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
