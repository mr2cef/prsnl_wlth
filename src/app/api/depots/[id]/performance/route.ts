import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { DateRangeQuery, IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { loadPerformanceTimeline } from "@/lib/performance";
import { thinTimeline } from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";

export const GET = apiRoute(
  {
    params: IdParams,
    query: DateRangeQuery,
  },
  async ({ user, params, query }) => {
    const depot = await findDepotForUser(params.id, user.id, "read");
    if (!depot) throw notFound();

    const transactions = await prisma.transaction.findMany({
      where: { depotId: depot.id },
      orderBy: { date: "asc" },
    });
    const points = await loadPerformanceTimeline(depot, transactions, query.from, query.to);
    return thinTimeline(points, transactions);
  },
);
