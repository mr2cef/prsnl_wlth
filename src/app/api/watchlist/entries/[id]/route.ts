import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { prisma } from "@/lib/prisma";

export const DELETE = apiRoute(
  { params: z.object({ id: z.string() }) },
  async ({ user, params }) => {
    // deleteMany: only the user's own entry, and no error if it is already gone
    await prisma.watchlistEntry.deleteMany({ where: { id: params.id, userId: user.id } });
  },
);
