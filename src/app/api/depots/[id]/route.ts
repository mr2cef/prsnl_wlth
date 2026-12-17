import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { UpdateDepotSchema } from "@/lib/api/schemas";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { setDepotCurrency } from "@/lib/transactions";

const WITH_OWNER = { owner: { select: { id: true, name: true } } } as const;

export const PATCH = apiRoute(
  { params: IdParams, body: UpdateDepotSchema },
  async ({ user, params, body }) => {
    const depot = await findDepotForUser(params.id, user.id, "owner");
    if (!depot) throw notFound();

    // Zod drops keys that were not sent, so Prisma only updates the given fields
    const update = prisma.depot.update({
      where: { id: depot.id },
      data: body,
      include: WITH_OWNER,
    });
    if (!body.currency || body.currency === depot.currency) return update;

    // A new depot currency changes the trade-day rate of every transaction
    await setDepotCurrency(depot.id, body.currency, update);
    return prisma.depot.findUnique({ where: { id: depot.id }, include: WITH_OWNER });
  },
);

export const DELETE = apiRoute({ params: IdParams }, async ({ user, params }) => {
  if (!(await findDepotForUser(params.id, user.id, "owner"))) throw notFound();
  await prisma.depot.delete({ where: { id: params.id } });
});
