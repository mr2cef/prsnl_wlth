import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { UpdateDepotSchema } from "@/lib/api/schemas";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { fxRateUpdates } from "@/lib/transactions";

export const GET = apiRoute({ params: IdParams }, async ({ user, params }) => {
  const depot = await findDepotForUser(params.id, user.id, "read", {
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });
  if (!depot) throw notFound();
  return depot;
});

export const PATCH = apiRoute(
  { params: IdParams, body: UpdateDepotSchema },
  async ({ user, params, body }) => {
    const depot = await findDepotForUser(params.id, user.id, "owner");
    if (!depot) throw notFound();

    // A new depot currency changes the trade-day rate of every transaction
    const rateUpdates =
      body.currency && body.currency !== depot.currency
        ? await fxRateUpdates(depot.id, body.currency)
        : [];
    // Zod drops keys that were not sent, so Prisma only updates the given fields
    const [updated] = await prisma.$transaction([
      prisma.depot.update({
        where: { id: params.id },
        data: body,
        include: { owner: { select: { id: true, name: true } } },
      }),
      ...rateUpdates,
    ]);
    return updated;
  },
);

export const DELETE = apiRoute({ params: IdParams }, async ({ user, params }) => {
  if (!(await findDepotForUser(params.id, user.id, "owner"))) throw notFound();
  await prisma.depot.delete({ where: { id: params.id } });
});
