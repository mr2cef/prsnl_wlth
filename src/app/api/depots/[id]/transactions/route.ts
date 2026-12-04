import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { warmTickerCacheOnAdd } from "@/lib/stock/service";
import { TransactionInputSchema, ensureStocks, toTransactionCreateData } from "@/lib/transactions";

const Params = z.object({ id: z.string() });

export const GET = apiRoute({ params: Params }, async ({ user, params }) => {
  if (!(await findDepotForUser(params.id, user.id, "read"))) throw notFound();
  return prisma.transaction.findMany({ where: { depotId: params.id }, orderBy: { date: "asc" } });
});

export const POST = apiRoute(
  { params: Params, body: TransactionInputSchema, status: 201 },
  async ({ user, params, body }) => {
    if (!(await findDepotForUser(params.id, user.id, "write"))) throw notFound();

    if (body.ticker) await ensureStocks([body.ticker]);
    const transaction = await prisma.transaction.create({
      data: toTransactionCreateData(params.id, body),
    });
    if (body.ticker) await warmTickerCacheOnAdd(body.ticker);

    return transaction;
  },
);
