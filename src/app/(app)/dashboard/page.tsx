import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DepotCard } from "@/components/depot-card";
import { Plus } from "lucide-react";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login");
  }

  const myDepots = await prisma.depot.findMany({
    where: { ownerId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 6,
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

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
