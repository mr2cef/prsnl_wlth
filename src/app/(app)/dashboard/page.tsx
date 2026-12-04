import { Plus } from "lucide-react";
import Link from "next/link";

import { DepotCard } from "@/components/depot-card";
import { GroupLabel, PageHeader } from "@/components/page-header";
import { PortfolioAllocationChart } from "@/components/portfolio-allocation-chart";
import type { AllocationEntry } from "@/components/portfolio-allocation-chart";
import type { CurrencyGroupSummary } from "@/components/portfolio-kpi-cards";
import { PortfolioKpiCards } from "@/components/portfolio-kpi-cards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Prisma } from "@/generated/prisma/client";
import { loadDepotValuation } from "@/lib/depot-valuation";
import { computePerformanceTimeline } from "@/lib/performance";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const ZERO = new Prisma.Decimal(0);

/** Sum, or null if any value is unknown. */
function sumKnown(values: (Prisma.Decimal | null)[]): Prisma.Decimal | null {
  return values.every((v) => v != null) ? values.reduce((a, b) => a.plus(b), ZERO) : null;
}

export default async function DashboardPage() {
  const user = await requireUser();

  const myDepots = await prisma.depot.findMany({
    where: { ownerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const depots = await Promise.all(
    myDepots.map(async (depot) => {
      const { transactions, valuation } = await loadDepotValuation(depot);
      const sparklineData = await computePerformanceTimeline(
        transactions,
        depot.currency,
        thirtyDaysAgo,
      );
      return { depot, valuation, sparklineData };
    }),
  );

  // Depots in different currencies are not added up
  const byCurrency = new Map<string, typeof depots>();
  for (const d of depots) {
    byCurrency.set(d.depot.currency, [...(byCurrency.get(d.depot.currency) ?? []), d]);
  }
  const currencyGroups = [...byCurrency].map(([currency, group]) => {
    const value = sumKnown(group.map((d) => d.valuation.totalValue));
    const invested = sumKnown(group.map((d) => d.valuation.invested));
    const incomplete = group.some((d) => d.valuation.pnl == null);
    const pnl = incomplete || !value || !invested ? null : value.minus(invested);
    const summary: CurrencyGroupSummary = {
      currency,
      totalMarketValue: value?.toNumber() ?? null,
      totalInvested: invested?.toNumber() ?? null,
      pnl: pnl?.toNumber() ?? null,
      pnlPct: pnl && invested?.gt(0) ? pnl.dividedBy(invested).times(100).toNumber() : null,
    };
    const allocation: AllocationEntry[] = group.flatMap(({ depot, valuation }) =>
      valuation.totalValue ? [{ name: depot.name, value: valuation.totalValue.toNumber() }] : [],
    );
    return { summary, allocation, incomplete };
  });

  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title={`Welcome back${user.name ? `, ${user.name}` : ""}`}
        description="Here is an overview of your depots"
      />

      {/* Portfolio Summary — only shown when user has depots */}
      {currencyGroups.length > 0 && (
        <section>
          <GroupLabel className="mb-3">Depot Summary</GroupLabel>
          <div className="space-y-6">
            {currencyGroups.map(({ summary, allocation, incomplete }) => (
              <div key={summary.currency}>
                {currencyGroups.length > 1 && (
                  <p className="mb-2 text-xs text-muted-foreground">{summary.currency} Depots</p>
                )}
                <PortfolioKpiCards group={summary} />
                {incomplete && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Some holdings have no current price or FX rate yet and are not included.
                  </p>
                )}
                <div className="mt-4">
                  <PortfolioAllocationChart data={allocation} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <GroupLabel>My Depots</GroupLabel>
          <Button asChild size="sm" variant="outline">
            <Link href="/depots/new">
              <Plus className="mr-1 h-3 w-3" />
              New
            </Link>
          </Button>
        </div>

        {myDepots.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {depots.map(({ depot, valuation, sparklineData }) => (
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
                marketValue={valuation.totalValue?.toNumber() ?? null}
                pnlPct={valuation.pnlPct?.toNumber() ?? null}
                sparklineData={sparklineData}
              />
            ))}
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
