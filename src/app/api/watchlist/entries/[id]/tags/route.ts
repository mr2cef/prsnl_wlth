import { z } from "zod";

import { badRequest, notFound } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";

/** Replaces all tags of a watchlist entry. */
export const PUT = apiRoute(
  { params: IdParams, body: z.object({ tagIds: z.array(z.string()) }) },
  async ({ user, params: { id }, body: { tagIds } }) => {
    const entry = await prisma.watchlistEntry.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!entry) throw notFound();

    const uniqueTagIds = [...new Set(tagIds)];
    // Only the user's own tags may be assigned
    const ownedTags = await prisma.tag.count({
      where: { id: { in: uniqueTagIds }, userId: user.id },
    });
    if (ownedTags !== uniqueTagIds.length) throw badRequest("Invalid tag IDs");

    await prisma.$transaction([
      prisma.watchlistTag.deleteMany({ where: { entryId: id } }),
      prisma.watchlistTag.createMany({
        data: uniqueTagIds.map((tagId) => ({ entryId: id, tagId })),
      }),
    ]);
  },
);
