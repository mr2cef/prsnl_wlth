import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { TransactionInputSchema, ensureStocks, toTransactionsCreateData } from "@/lib/transactions";

export const POST = apiRoute(
  {
    params: IdParams,
    body: z.object({ rows: z.array(TransactionInputSchema).min(1).max(500) }),
    status: 201,
  },
  async ({ user, params, body }) => {
    const depot = await findDepotForUser(params.id, user.id, "write");
    if (!depot) throw notFound();

    const data = await toTransactionsCreateData(depot, body.rows);
    await ensureStocks(body.rows.flatMap((r) => (r.ticker ? [r.ticker] : [])));
    // All rows or none
    const rows = await prisma.$transaction(data.map((d) => prisma.transaction.create({ data: d })));
    return { created: rows.length, rows };
  },
);
