import { type NextRequest } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteParams = { params: Promise<{ id: string }> };

const AssignTagsSchema = z.object({
  tagIds: z.array(z.string()),
});

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { id } = await params;

  // Verify entry ownership
  const entry = await prisma.watchlistEntry.findFirst({
    where: { id, userId: session.user.id },
    select: { id: true },
  });
  if (!entry) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = AssignTagsSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({ error: "Validation failed", details: result.error.flatten() }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const { tagIds } = result.data;

  // Verify tag ownership — prevents cross-user tag assignment
  if (tagIds.length > 0) {
    const ownedTags = await prisma.tag.findMany({
      where: { id: { in: tagIds }, userId: session.user.id },
      select: { id: true },
    });
    if (ownedTags.length !== tagIds.length) {
      return new Response(JSON.stringify({ error: "Invalid tag IDs" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  // Atomic replace: delete existing tag assignments and create new ones
  await prisma.$transaction([
    prisma.watchlistTag.deleteMany({ where: { entryId: id } }),
    prisma.watchlistTag.createMany({
      data: tagIds.map((tagId) => ({ entryId: id, tagId })),
    }),
  ]);

  return new Response(null, { status: 204 });
}
