import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { findDepotForUser } from "@/lib/depot-access";
import { computePerformanceTimeline } from "@/lib/performance";
import { prisma } from "@/lib/prisma";

export const GET = apiRoute(
  {
    params: z.object({ id: z.string() }),
    query: z.object({
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
    }),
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
