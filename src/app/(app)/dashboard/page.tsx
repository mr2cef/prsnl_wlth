import { Plus } from "lucide-react";
import Link from "next/link";

import { DepotCard } from "@/components/depot-card";
import { EmptyState } from "@/components/empty-state";
import { GroupLabel, PageHeader } from "@/components/page-header";
import { PortfolioAllocationChart } from "@/components/portfolio-allocation-chart";
import { PortfolioKpiCards } from "@/components/portfolio-kpi-cards";
import { Button } from "@/components/ui/button";
import { summarizeByCurrency } from "@/lib/depot-summary";
import { loadDepotValuation } from "@/lib/depot-valuation";
import { computePerformanceTimeline } from "@/lib/performance";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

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

  const currencyGroups = summarizeByCurrency(
    depots.map(({ depot, valuation }) => ({
      name: depot.name,
      currency: depot.currency,
      valuation,
    })),
  );

  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title={`Welcome back${user.name ? `, ${user.name}` : ""}`}
        description="Here is an overview of your depots"
      />

      {/* Portfolio Summary — only shown when user has depots */}
      {currencyGroups.length > 0 && (
        <section>
          <GroupLabel className="mb-3">Depot summary</GroupLabel>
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
          <GroupLabel>My depots</GroupLabel>
          <Button asChild size="sm" variant="outline">
            <Link href="/depots/new">
              <Plus className="h-3 w-3" />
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
                marketValue={valuation.totalValue.toNumber()}
                pnlPct={valuation.pnlPct?.toNumber() ?? null}
                sparklineData={sparklineData}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No depots yet"
            description="A depot holds the transactions of one account or strategy."
            action={
              <Button asChild size="sm">
                <Link href="/depots/new">Create depot</Link>
              </Button>
            }
          />
        )}
      </section>
    </div>
  );
}
