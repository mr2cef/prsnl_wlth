import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const CreateDepotSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(500).optional(),
  currency: z.string().length(3).default("EUR"),
  isPublic: z.boolean().default(false),
});

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const depots = await prisma.depot.findMany({
    where: {
      OR: [
        { ownerId: session.user.id },             // All own depots (public or private)
        {
          isPublic: true,
          NOT: { ownerId: session.user.id },       // Other users' public depots only
        },
        {
          isPublic: false,
          NOT: { ownerId: session.user.id },
          shares: { some: { userId: session.user.id } }, // Shared private depots
        },
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      owner: { select: { id: true, name: true } },
      _count: { select: { transactions: true } },
    },
  });

  return NextResponse.json(depots);
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);

  if (!body) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const result = CreateDepotSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: result.error.flatten() },
      { status: 400 }
    );
  }

  const depot = await prisma.depot.create({
    data: {
      name: result.data.name,
      description: result.data.description,
      currency: result.data.currency,
      isPublic: result.data.isPublic,
      ownerId: session.user.id,
    },
    include: {
      owner: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(depot, { status: 201 });
}
