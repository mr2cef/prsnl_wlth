import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Settings, Globe, Lock } from "lucide-react";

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

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">{depot.name}</h1>
            <Badge
              variant={depot.isPublic ? "outline" : "secondary"}
              className="flex items-center gap-1"
            >
              {depot.isPublic ? (
                <><Globe className="h-3 w-3" /> Public</>
              ) : (
                <><Lock className="h-3 w-3" /> Private</>
              )}
            </Badge>
          </div>
          {!isOwner && depot.owner.name && (
            <p className="text-sm text-muted-foreground mt-1">by {depot.owner.name}</p>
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

      {/* Holdings placeholder — Phase 3 fills this in */}
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">
            Holdings and transactions will appear here in a later phase.
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            {depot._count.transactions} transaction{depot._count.transactions !== 1 ? "s" : ""}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
