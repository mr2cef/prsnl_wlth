import { type NextRequest } from "next/server";
import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const UpdateTransactionSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .optional(),
  quantity: z.coerce.number().positive().optional(),
  price: z.coerce.number().positive().optional(),
  fees: z.coerce.number().min(0).optional(),
  currency: z
    .string()
    .length(3)
    .transform((s) => s.toUpperCase())
    .optional(),
  notes: z.string().max(500).optional().nullable(),
});

type RouteParams = { params: Promise<{ id: string; txnId: string }> };

// Serialize Decimal and BigInt fields for JSON.stringify
function serializeRow(row: unknown): unknown {
  return JSON.parse(
    JSON.stringify(row, (_, v) =>
      typeof v === "bigint" ? v.toString() : v instanceof Prisma.Decimal ? v.toString() : v,
    ),
  );
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { id: depotId, txnId } = await params;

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

  // Reject type/ticker changes
  if ("type" in body || "ticker" in body) {
    return new Response(JSON.stringify({ error: "Type and ticker cannot be changed" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = UpdateTransactionSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({ error: "Validation failed", details: result.error.flatten() }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const data = result.data;

  // Build Prisma update data
  const updateData: Record<string, unknown> = {};
  if (data.date !== undefined) updateData.date = new Date(data.date + "T00:00:00.000Z");
  if (data.quantity !== undefined) updateData.quantity = new Prisma.Decimal(data.quantity);
  if (data.price !== undefined) updateData.price = new Prisma.Decimal(data.price);
  if (data.fees !== undefined) updateData.fees = new Prisma.Decimal(data.fees);
  if (data.currency !== undefined) updateData.currency = data.currency;
  if (data.notes !== undefined) updateData.notes = data.notes;

  // updateMany with ownership guard — returns count, not the row
  const { count } = await prisma.transaction.updateMany({
    where: {
      id: txnId,
      depotId,
      depot: {
        OR: [
          { ownerId: session.user.id },
          { shares: { some: { userId: session.user.id, accessLevel: "write" } } },
        ],
      },
    },
    data: updateData,
  });

  if (count === 0) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Fetch updated row for response
  const updated = await prisma.transaction.findUnique({ where: { id: txnId } });
  return new Response(JSON.stringify(serializeRow(updated)), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const { id: depotId, txnId } = await params;

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { count } = await prisma.transaction.deleteMany({
    where: {
      id: txnId,
      depotId,
      depot: {
        OR: [
          { ownerId: session.user.id },
          { shares: { some: { userId: session.user.id, accessLevel: "write" } } },
        ],
      },
    },
  });

  if (count === 0) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ success: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
