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

  const groups = [
    { label: "My depots", depots: depots.filter((d) => d.ownerId === user.id) },
    { label: "Shared with me", depots: depots.filter((d) => d.ownerId !== user.id && !d.isPublic) },
    { label: "Public depots", depots: depots.filter((d) => d.ownerId !== user.id && d.isPublic) },
  ].filter((g) => g.depots.length > 0);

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

      {groups.map((group) => (
        <section key={group.label}>
          <GroupLabel className="mb-3">{group.label}</GroupLabel>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.depots.map((depot) => (
              <DepotCard
                key={depot.id}
                id={depot.id}
                name={depot.name}
                description={depot.description}
                isPublic={depot.isPublic}
                currency={depot.currency}
                ownerName={depot.owner.name}
                isOwner={depot.ownerId === user.id}
                isShared={depot.ownerId !== user.id && !depot.isPublic}
                transactionCount={depot._count.transactions}
              />
            ))}
          </div>
        </section>
      ))}

      {groups.length === 0 && (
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
