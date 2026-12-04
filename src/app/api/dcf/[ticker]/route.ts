import { type NextRequest } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type RouteParams = { params: Promise<{ ticker: string }> };

const OverrideSchema = z.object({
  baseFcf: z.number().nullable().optional(),
  growthRate1: z.number().min(-1).max(10).nullable().optional(),
  growthRate2: z.number().min(-1).max(10).nullable().optional(),
  terminalGrowthRate: z.number().min(-1).max(1).nullable().optional(),
  discountRate: z.number().min(0.001).max(2).nullable().optional(),
  stage1Years: z.number().int().min(1).max(20).nullable().optional(),
  stage2Years: z.number().int().min(1).max(20).nullable().optional(),
});

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { ticker } = await params;
  const upperTicker = ticker.toUpperCase();

  const body = await request.json().catch(() => null);
  if (!body) {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = OverrideSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({ error: "Validation failed", details: result.error.flatten() }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  await prisma.dcfOverride.upsert({
    where: { userId_ticker: { userId: session.user.id, ticker: upperTicker } },
    create: { userId: session.user.id, ticker: upperTicker, ...result.data },
    update: result.data,
  });

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { ticker } = await params;
  const upperTicker = ticker.toUpperCase();

  // deleteMany: no throw if not found; ownership check built-in via userId filter
  await prisma.dcfOverride.deleteMany({
    where: { userId: session.user.id, ticker: upperTicker },
  });

  return new Response(null, { status: 204 });
}
