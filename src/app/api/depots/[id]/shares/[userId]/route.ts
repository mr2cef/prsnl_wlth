import { z } from "zod";

import { notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";

import { SHARE_INCLUDE } from "../share-include";

const Params = z.object({ id: z.string(), userId: z.string() });

/** Loads the share; the caller must own the depot. */
async function requireShare(ownerId: string, depotId: string, userId: string) {
  if (!(await findDepotForUser(depotId, ownerId, "owner"))) throw notFound();
  const where = { depotId_userId: { depotId, userId } };
  if (!(await prisma.depotShare.findUnique({ where }))) throw notFound();
  return where;
}

export const PATCH = apiRoute(
  { params: Params, body: z.object({ accessLevel: z.enum(["read", "write"]) }) },
  async ({ user, params, body }) => {
    const where = await requireShare(user.id, params.id, params.userId);
    return prisma.depotShare.update({ where, data: body, include: SHARE_INCLUDE });
  },
);

export const DELETE = apiRoute({ params: Params }, async ({ user, params }) => {
  const where = await requireShare(user.id, params.id, params.userId);
  await prisma.depotShare.delete({ where });
});
