import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { prisma } from "@/lib/prisma";

const MIN_QUERY_LENGTH = 2;

export const GET = apiRoute(
  { query: z.object({ q: z.string().default("") }) },
  async ({ user, query: { q } }) => {
    if (q.length < MIN_QUERY_LENGTH) return [];

    return prisma.user.findMany({
      where: {
        NOT: { id: user.id },
        OR: [{ email: { contains: q } }, { name: { contains: q } }],
      },
      select: { id: true, name: true, email: true },
      take: 10,
    });
  },
);
