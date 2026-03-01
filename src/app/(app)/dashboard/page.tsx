import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DepotCard } from "@/components/depot-card";
import { PortfolioKpiCards } from "@/components/portfolio-kpi-cards";
import type { CurrencyGroupSummary } from "@/components/portfolio-kpi-cards";
import { PortfolioAllocationChart } from "@/components/portfolio-allocation-chart";
import type { AllocationEntry } from "@/components/portfolio-allocation-chart";
import { computePerformanceTimeline } from "@/lib/performance";
import { Plus } from "lucide-react";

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
    })
  );

  // Aggregate by currency group
  const byCurrencyMap = new Map<string, typeof depotTimelines>();
  for (const dt of depotTimelines) {
    const group = byCurrencyMap.get(dt.currency) ?? [];
    group.push(dt);
    byCurrencyMap.set(dt.currency, group);
  }

  const currencyGroups: CurrencyGroupSummary[] = Array.from(byCurrencyMap.entries()).map(
    ([currency, summaries]) => {
      const totalMarketValue = summaries.reduce(
        (sum, d) => sum + (d.lastPoint?.totalDepotValue ?? 0),
        0
      );
      const totalInvested = summaries.reduce(
        (sum, d) => sum + (d.lastPoint?.investedCapital ?? 0),
        0
      );
      const pnl = totalMarketValue - totalInvested;
      const pnlPct = totalInvested > 0 ? (pnl / totalInvested) * 100 : 0;
      return { currency, totalMarketValue, totalInvested, pnl, pnlPct };
    }
  );

  // Build allocation entries per currency group
  const allocationsByCurrency = new Map<string, AllocationEntry[]>();
  for (const [currency, summaries] of byCurrencyMap.entries()) {
    const entries: AllocationEntry[] = summaries.map((s) => ({
      name: s.depotName,
      value: s.lastPoint?.totalDepotValue ?? 0,
    }));
    allocationsByCurrency.set(currency, entries);
  }

  // Build per-depot lookup for DepotCard props
  const depotSummaryMap = new Map(
    depotTimelines.map((dt) => [
      dt.depotId,
      {
        marketValue: dt.lastPoint?.totalDepotValue ?? null,
        pnlPct:
          dt.lastPoint && dt.lastPoint.investedCapital > 0
            ? ((dt.lastPoint.totalDepotValue - dt.lastPoint.investedCapital) /
                dt.lastPoint.investedCapital) *
              100
            : null,
        sparklineData: dt.chartPoints,
      },
    ])
  );

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Welcome back{session.user.name ? `, ${session.user.name}` : ""}
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Here is an overview of your depots
        </p>
      </div>

      {/* Portfolio Summary — only shown when user has depots */}
      {currencyGroups.length > 0 && (
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Portfolio Summary
          </h2>
          <div className="space-y-6">
            {currencyGroups.map((group) => (
              <div key={group.currency}>
                {currencyGroups.length > 1 && (
                  <p className="text-xs text-muted-foreground mb-2">{group.currency} Portfolio</p>
                )}
                <PortfolioKpiCards group={group} />
                {/* Allocation donut chart — one per currency group */}
                {allocationsByCurrency.get(group.currency) && (
                  <div className="mt-4">
                    <PortfolioAllocationChart
                      data={allocationsByCurrency.get(group.currency)!}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            My Depots
          </h2>
          <Button asChild size="sm" variant="outline">
            <Link href="/depots/new">
              <Plus className="h-3 w-3 mr-1" />
              New
            </Link>
          </Button>
        </div>

        {myDepots.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
              <p className="text-muted-foreground mb-4">No depots yet. Create your first one.</p>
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
