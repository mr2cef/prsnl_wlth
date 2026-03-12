import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { AdminUserTable } from "@/components/admin-user-table";
import { Badge } from "@/components/ui/badge";

export default async function AdminUsersPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // Fetch all users via Better Auth admin API
  const { users } = await auth.api.listUsers({
    headers: await headers(),
    query: {
      sortBy: "createdAt",
      sortDirection: "asc",
      limit: 100,
    },
  });

  // Parallel: depot counts + last active sessions
  const [depotCounts, lastSessions] = await Promise.all([
    prisma.depot.groupBy({
      by: ["ownerId"],
      _count: { id: true },
    }),
    prisma.session.findMany({
      orderBy: { updatedAt: "desc" },
      distinct: ["userId"],
      select: { userId: true, updatedAt: true },
    }),
  ]);

  const depotCountMap = new Map(depotCounts.map((d) => [d.ownerId, d._count.id]));
  const lastActiveMap = new Map(lastSessions.map((s) => [s.userId, s.updatedAt]));

  const enrichedUsers = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role ?? null,
    createdAt: u.createdAt,
    depotCount: depotCountMap.get(u.id) ?? 0,
    lastActive: lastActiveMap.get(u.id) ?? null,
  }));

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold text-foreground">Users</h1>
        <Badge variant="secondary">{users.length}</Badge>
      </div>
      <AdminUserTable
        users={enrichedUsers}
        currentUserId={session!.user.id}
      />
    </div>
  );
}
