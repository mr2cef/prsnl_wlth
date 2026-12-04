import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";

const UpdateDepotSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  isPublic: z.boolean().optional(),
  currency: z.string().length(3).optional(),
});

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
    if (!(await findDepotForUser(params.id, user.id, "owner"))) throw notFound();

    // Zod drops keys that were not sent, so Prisma only updates the given fields
    return prisma.depot.update({
      where: { id: params.id },
      data: body,
      include: { owner: { select: { id: true, name: true } } },
    });
  },
);

export const DELETE = apiRoute({ params: IdParams }, async ({ user, params }) => {
  if (!(await findDepotForUser(params.id, user.id, "owner"))) throw notFound();
  await prisma.depot.delete({ where: { id: params.id } });
});
