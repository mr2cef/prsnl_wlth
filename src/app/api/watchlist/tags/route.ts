import { type NextRequest } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CreateTagSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(50)
    .transform((s) => s.trim()),
  color: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const tags = await prisma.tag.findMany({
    where: { userId: session.user.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, color: true },
  });

  return new Response(JSON.stringify(tags), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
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

  const result = CreateTagSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({ error: "Validation failed", details: result.error.flatten() }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  try {
    const tag = await prisma.tag.create({
      data: { name: result.data.name, color: result.data.color ?? null, userId: session.user.id },
    });
    return new Response(JSON.stringify({ id: tag.id, name: tag.name, color: tag.color }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      return new Response(JSON.stringify({ error: "Tag already exists" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw error;
  }
}
