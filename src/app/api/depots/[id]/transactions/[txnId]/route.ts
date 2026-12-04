import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { TransactionUpdateSchema, toTransactionUpdateData } from "@/lib/transactions";

const Params = z.object({ id: z.string(), txnId: z.string() });

/** Matches the transaction only if the user may write to its depot. */
const writableTransaction = (userId: string, depotId: string, txnId: string) => ({
  id: txnId,
  depotId,
  depot: depotAccessWhere(userId, "write"),
});

export const PUT = apiRoute(
  { params: Params, body: TransactionUpdateSchema },
  async ({ user, params, body }) => {
    const { count } = await prisma.transaction.updateMany({
      where: writableTransaction(user.id, params.id, params.txnId),
      data: toTransactionUpdateData(body),
    });
    if (count === 0) throw notFound();
    return prisma.transaction.findUnique({ where: { id: params.txnId } });
  },
);

export const DELETE = apiRoute({ params: Params }, async ({ user, params }) => {
  const { count } = await prisma.transaction.deleteMany({
    where: writableTransaction(user.id, params.id, params.txnId),
  });
  if (count === 0) throw notFound();
  return { success: true };
});
