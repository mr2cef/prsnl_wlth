import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const AddShareSchema = z.object({
  userId: z.string().min(1),
  accessLevel: z.enum(["read", "write"]).default("read"),
});

type RouteParams = { params: Promise<{ id: string }> };

// GET /api/depots/[id]/shares — list current shares (owner only)
export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const depot = await prisma.depot.findFirst({
    where: { id, ownerId: session.user.id },
  });
  if (!depot) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const shares = await prisma.depotShare.findMany({
    where: { depotId: id },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(shares);
}

// POST /api/depots/[id]/shares — add share { userId, accessLevel }
export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const depot = await prisma.depot.findFirst({
    where: { id, ownerId: session.user.id },
  });
  if (!depot) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const result = AddShareSchema.safeParse(body);
  if (!result.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });

  const { userId, accessLevel } = result.data;

  // Prevent self-share
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Cannot share with yourself" }, { status: 400 });
  }

  // Verify target user exists
  const targetUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!targetUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // Upsert — idempotent if already shared
  const share = await prisma.depotShare.upsert({
    where: { depotId_userId: { depotId: id, userId } },
    create: { depotId: id, userId, accessLevel },
    update: { accessLevel },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return NextResponse.json(share, { status: 201 });
}
