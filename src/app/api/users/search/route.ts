import { apiRoute } from "@/lib/api/handler";
import { MIN_SEARCH_LENGTH, SearchQuery } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";

export const GET = apiRoute({ query: SearchQuery }, async ({ user, query: { q } }) => {
  if (q.length < MIN_SEARCH_LENGTH) return [];

  return prisma.user.findMany({
    where: {
      NOT: { id: user.id },
      OR: [{ email: { contains: q } }, { name: { contains: q } }],
    },
    select: { id: true, name: true, email: true },
    take: 10,
  });
});
