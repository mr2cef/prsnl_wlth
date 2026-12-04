import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const UpdateShareSchema = z.object({
  accessLevel: z.enum(["read", "write"]),
});

type RouteParams = { params: Promise<{ id: string; userId: string }> };

// PATCH /api/depots/[id]/shares/[userId] — update accessLevel
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { id, userId } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const depot = await prisma.depot.findFirst({
    where: { id, ownerId: session.user.id },
  });
  if (!depot) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const result = UpdateShareSchema.safeParse(body);
  if (!result.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });

  const share = await prisma.depotShare.findUnique({
    where: { depotId_userId: { depotId: id, userId } },
  });
  if (!share) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.depotShare.update({
    where: { depotId_userId: { depotId: id, userId } },
    data: { accessLevel: result.data.accessLevel },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json(updated);
}

// DELETE /api/depots/[id]/shares/[userId] — remove share
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id, userId } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const depot = await prisma.depot.findFirst({
    where: { id, ownerId: session.user.id },
  });
  if (!depot) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const share = await prisma.depotShare.findUnique({
    where: { depotId_userId: { depotId: id, userId } },
  });
  if (!share) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.depotShare.delete({
    where: { depotId_userId: { depotId: id, userId } },
  });

  return new NextResponse(null, { status: 204 });
}
