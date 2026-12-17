import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { warmTickerCacheOnAdd } from "@/lib/stock/service";
import {
  TransactionInputSchema,
  ensureStocks,
  reconcileFxRates,
  toTransactionsCreateData,
} from "@/lib/transactions";

export const GET = apiRoute({ params: IdParams }, async ({ user, params }) => {
  if (!(await findDepotForUser(params.id, user.id, "read"))) throw notFound();
  return prisma.transaction.findMany({ where: { depotId: params.id }, orderBy: { date: "asc" } });
});

export const POST = apiRoute(
  { params: IdParams, body: TransactionInputSchema, status: 201 },
  async ({ user, params, body }) => {
    const depot = await findDepotForUser(params.id, user.id, "write");
    if (!depot) throw notFound();

    const [data] = await toTransactionsCreateData(depot, [body]);
    if (body.ticker) await ensureStocks([body.ticker]);
    const transaction = await prisma.transaction.create({ data });
    await reconcileFxRates(depot.id, depot.currency, [transaction.id]);
    if (body.ticker) await warmTickerCacheOnAdd(body.ticker);

    return transaction;
  },
);
