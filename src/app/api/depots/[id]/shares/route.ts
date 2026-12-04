import { z } from "zod";

import { badRequest, notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";

import { SHARE_INCLUDE } from "./share-include";

const AddShareSchema = z.object({
  userId: z.string().min(1),
  accessLevel: z.enum(["read", "write"]).default("read"),
});

export const GET = apiRoute({ params: IdParams }, async ({ user, params }) => {
  if (!(await findDepotForUser(params.id, user.id, "owner"))) throw notFound();

  return prisma.depotShare.findMany({
    where: { depotId: params.id },
    include: SHARE_INCLUDE,
    orderBy: { createdAt: "asc" },
  });
});

export const POST = apiRoute(
  { params: IdParams, body: AddShareSchema, status: 201 },
  async ({ user, params, body }) => {
    if (!(await findDepotForUser(params.id, user.id, "owner"))) throw notFound();
    if (body.userId === user.id) throw badRequest("Cannot share with yourself");

    const target = await prisma.user.findUnique({
      where: { id: body.userId },
      select: { id: true },
    });
    if (!target) throw notFound("User not found");

    // Upsert keeps sharing idempotent
    return prisma.depotShare.upsert({
      where: { depotId_userId: { depotId: params.id, userId: body.userId } },
      create: { depotId: params.id, ...body },
      update: { accessLevel: body.accessLevel },
      include: SHARE_INCLUDE,
    });
  },
);
