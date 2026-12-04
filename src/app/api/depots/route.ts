import { apiRoute } from "@/lib/api/handler";
import { CreateDepotSchema } from "@/lib/api/schemas";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";

export const GET = apiRoute({}, async ({ user }) =>
  prisma.depot.findMany({
    where: depotAccessWhere(user.id, "read"),
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  }),
);

export const POST = apiRoute({ body: CreateDepotSchema, status: 201 }, async ({ user, body }) =>
  prisma.depot.create({
    data: { ...body, ownerId: user.id },
    include: { owner: { select: { id: true, name: true } } },
  }),
);
