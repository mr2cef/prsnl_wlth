import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { DateRangeQuery, IdParams } from "@/lib/api/schemas";
import { filterByRange } from "@/lib/chart-range";
import { findDepotForUser } from "@/lib/depot-access";
import { depotKpis, type DepotPerformance } from "@/lib/depot-kpis";
import { loadPerformanceTimeline } from "@/lib/performance";
import { thinTimeline } from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";
import { isoDay } from "@/lib/stock/fx-history";

export const GET = apiRoute(
  {
    params: IdParams,
    query: DateRangeQuery,
  },
  async ({ user, params, query }): Promise<DepotPerformance> => {
    const depot = await findDepotForUser(params.id, user.id, "read");
    if (!depot) throw notFound();

    const transactions = await prisma.transaction.findMany({
      where: { depotId: depot.id },
      orderBy: { date: "asc" },
    });
    // The client sends days; coerced to UTC midnight, isoDay gives them back unchanged
    const range = {
      from: query.from && isoDay(query.from),
      to: query.to && isoDay(query.to),
    };
    const timeline = await loadPerformanceTimeline(depot, transactions);
    return {
      points: thinTimeline(filterByRange(timeline, range), transactions),
      kpis: depotKpis(timeline, range),
    };
  },
);
