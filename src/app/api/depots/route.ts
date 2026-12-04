import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";

const CreateDepotSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(500).optional(),
  currency: z.string().length(3).default("EUR"),
  isPublic: z.boolean().default(false),
});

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
