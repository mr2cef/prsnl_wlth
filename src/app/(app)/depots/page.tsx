import { Plus } from "lucide-react";

import { AppLink } from "@/components/app-link";
import { DepotCard } from "@/components/depot-card";
import { EmptyState } from "@/components/empty-state";
import { GroupLabel, PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function DepotsPage() {
  const user = await requireUser();

  const depots = await prisma.depot.findMany({
    where: depotAccessWhere(user.id, "read"),
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  const myDepots = depots.filter((d) => d.ownerId === user.id);
  const publicDepots = depots.filter((d) => d.ownerId !== user.id && d.isPublic);
  const sharedDepots = depots.filter((d) => d.ownerId !== user.id && !d.isPublic);

  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <PageHeader
        title="Depots"
        description="Your depots, public depots, and depots shared with you"
        actions={
          <Button asChild>
            <AppLink href="/depots/new">
              <Plus className="h-4 w-4" />
              New depot
            </AppLink>
          </Button>
        }
      />

      {myDepots.length > 0 && (
        <section>
          <GroupLabel className="mb-3">My depots</GroupLabel>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myDepots.map((depot) => (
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
              />
            ))}
          </div>
        </section>
      )}

      {sharedDepots.length > 0 && (
        <section>
          <GroupLabel className="mb-3">Shared with me</GroupLabel>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sharedDepots.map((depot) => (
              <DepotCard
                key={depot.id}
                id={depot.id}
                name={depot.name}
                description={depot.description}
                isPublic={depot.isPublic}
                currency={depot.currency}
                ownerName={depot.owner.name}
                isOwner={false}
                isShared={true}
                transactionCount={depot._count.transactions}
              />
            ))}
          </div>
        </section>
      )}

      {publicDepots.length > 0 && (
        <section>
          <GroupLabel className="mb-3">Public depots</GroupLabel>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {publicDepots.map((depot) => (
              <DepotCard
                key={depot.id}
                id={depot.id}
                name={depot.name}
                description={depot.description}
                isPublic={depot.isPublic}
                currency={depot.currency}
                ownerName={depot.owner.name}
                isOwner={false}
                transactionCount={depot._count.transactions}
              />
            ))}
          </div>
        </section>
      )}

      {myDepots.length === 0 && publicDepots.length === 0 && sharedDepots.length === 0 && (
        <EmptyState
          title="No depots yet"
          description="A depot holds the transactions of one account or strategy."
          action={
            <Button asChild size="sm">
              <AppLink href="/depots/new">Create depot</AppLink>
            </Button>
          }
        />
      )}
    </div>
  );
}
