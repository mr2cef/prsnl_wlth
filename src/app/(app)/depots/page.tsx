import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DepotCard } from "@/components/depot-card";
import { Plus } from "lucide-react";

export default async function DepotsPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const depots = await prisma.depot.findMany({
    where: {
      OR: [
        { ownerId: session.user.id },
        {
          isPublic: true,
          NOT: { ownerId: session.user.id },
        },
        {
          isPublic: false,
          NOT: { ownerId: session.user.id },
          shares: { some: { userId: session.user.id } },
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  const myDepots = depots.filter((d) => d.ownerId === session.user.id);
  const publicDepots = depots.filter((d) => d.ownerId !== session.user.id && d.isPublic);
  const sharedDepots = depots.filter((d) => d.ownerId !== session.user.id && !d.isPublic);

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Depots</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Your portfolios, public depots, and depots shared with you
          </p>
        </div>
        <Button asChild>
          <Link href="/depots/new">
            <Plus className="h-4 w-4 mr-2" />
            New Depot
          </Link>
        </Button>
      </div>

      {myDepots.length > 0 && (
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            My Depots
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Shared with me
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Public Depots
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
        <div className="text-center py-16">
          <p className="text-muted-foreground">No depots yet.</p>
          <Button asChild className="mt-4">
            <Link href="/depots/new">Create your first depot</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
