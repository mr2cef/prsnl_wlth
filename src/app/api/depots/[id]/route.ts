import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const UpdateDepotSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  isPublic: z.boolean().optional(),
  currency: z.string().length(3).optional(),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params; // Next.js 16: params is a Promise
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const depot = await prisma.depot.findFirst({
    where: {
      id,
      OR: [
        { ownerId: session.user.id }, // Owner sees their own (public or private)
        { isPublic: true },           // Others see public depots
        { shares: { some: { userId: session.user.id } } }, // Shared private depots
      ],
    },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  if (!depot) {
    // Return 404 for both "not found" AND "private depot accessed by non-owner"
    // Never return 403 — that would reveal the depot exists
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(depot);
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only owner can update — check ownership first
  const existing = await prisma.depot.findFirst({
    where: { id, ownerId: session.user.id }, // ownerId-only — no isPublic check
  });

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);

  if (!body) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = UpdateDepotSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: result.error.flatten() },
      { status: 400 }
    );
  }

  const updated = await prisma.depot.update({
    where: { id },
    data: {
      ...(result.data.name !== undefined && { name: result.data.name }),
      ...(result.data.description !== undefined && { description: result.data.description }),
      ...(result.data.isPublic !== undefined && { isPublic: result.data.isPublic }),
      ...(result.data.currency !== undefined && { currency: result.data.currency }),
    },
    include: {
      owner: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only owner can delete
  const existing = await prisma.depot.findFirst({
    where: { id, ownerId: session.user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.depot.delete({ where: { id } });

  return new NextResponse(null, { status: 204 });
}
