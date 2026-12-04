import { z } from "zod";

import { conflict, isUniqueViolation } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { prisma } from "@/lib/prisma";

const TAG_SELECT = { id: true, name: true, color: true } as const;

const CreateTagSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(50)
    .transform((s) => s.trim()),
  color: z.string().nullish(),
});

export const GET = apiRoute({}, async ({ user }) =>
  prisma.tag.findMany({ where: { userId: user.id }, orderBy: { name: "asc" }, select: TAG_SELECT }),
);

export const POST = apiRoute({ body: CreateTagSchema, status: 201 }, async ({ user, body }) =>
  prisma.tag
    .create({
      data: { name: body.name, color: body.color ?? null, userId: user.id },
      select: TAG_SELECT,
    })
    .catch((error: unknown) => {
      throw isUniqueViolation(error) ? conflict("Tag already exists") : error;
    }),
);
