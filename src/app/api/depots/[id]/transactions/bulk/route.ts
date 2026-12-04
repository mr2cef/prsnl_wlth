import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { TransactionInputSchema, ensureStocks, toTransactionCreateData } from "@/lib/transactions";

export const POST = apiRoute(
  {
    params: IdParams,
    body: z.object({ rows: z.array(TransactionInputSchema).min(1).max(500) }),
    status: 201,
  },
  async ({ user, params, body }) => {
    if (!(await findDepotForUser(params.id, user.id, "write"))) throw notFound();

    await ensureStocks(body.rows.flatMap((r) => (r.ticker ? [r.ticker] : [])));
    // All rows or none
    const rows = await prisma.$transaction(
      body.rows.map((r) =>
        prisma.transaction.create({ data: toTransactionCreateData(params.id, r) }),
      ),
    );
    return { created: rows.length, rows };
  },
);
