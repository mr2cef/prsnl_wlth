import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import {
  TransactionUpdateSchema,
  toTransactionUpdateData,
  reconcileFxRates,
  toUtcDate,
  tradeDayFxRates,
} from "@/lib/transactions";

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
    const current = await prisma.transaction.findFirst({
      where: writableTransaction(user.id, params.id, params.txnId),
      select: { date: true, currency: true, depot: { select: { currency: true } } },
    });
    if (!current) throw notFound();

    // The rate follows date and currency; other edits keep the stored rate
    const currency = body.currency ?? current.currency;
    const date = body.date ? toUtcDate(body.date) : current.date;
    const rateChanges = currency !== current.currency || date.getTime() !== current.date.getTime();
    const [fxRate] = rateChanges
      ? await tradeDayFxRates(current.depot.currency, [{ currency, date }])
      : [undefined];
    const updated = await prisma.transaction.update({
      where: { id: params.txnId },
      data: toTransactionUpdateData(body, fxRate),
    });
    if (rateChanges) await reconcileFxRates(params.id, current.depot.currency, [updated.id]);
    return updated;
  },
);

export const DELETE = apiRoute({ params: Params }, async ({ user, params }) => {
  const { count } = await prisma.transaction.deleteMany({
    where: writableTransaction(user.id, params.id, params.txnId),
  });
  if (count === 0) throw notFound();
  return { success: true };
});
