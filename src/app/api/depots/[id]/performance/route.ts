import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { DateRangeQuery, IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { computePerformanceTimeline } from "@/lib/performance";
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
    return computePerformanceTimeline(transactions, depot.currency, query.from, query.to);
  },
);
