import { headers } from "next/headers";

import { AdminUserTable } from "@/components/admin-user-table";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export default async function AdminUsersPage() {
  const admin = await requireAdmin();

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
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6">
      <AdminUserTable users={enrichedUsers} currentUserId={admin.id} />
    </div>
  );
}
