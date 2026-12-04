import { type NextRequest } from "next/server";
import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// Per-row validation — mirrors single-row endpoint schema
const CreateTransactionSchema = z
  .object({
    type: z.enum(["BUY", "SELL", "CASH_IN", "CASH_OUT", "DIVIDEND"]),
    ticker: z
      .string()
      .min(1)
      .max(20)
      .transform((s) => s.toUpperCase().trim())
      .optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
    quantity: z.coerce.number().positive().optional(),
    price: z.coerce.number().positive(),
    fees: z.coerce.number().min(0).default(0),
    currency: z
      .string()
      .length(3)
      .transform((s) => s.toUpperCase()),
    notes: z.string().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "BUY" || data.type === "SELL") {
      if (!data.ticker)
        ctx.addIssue({ code: "custom", path: ["ticker"], message: "Required for BUY/SELL" });
      if (data.quantity == null)
        ctx.addIssue({ code: "custom", path: ["quantity"], message: "Required for BUY/SELL" });
    }
    if (data.type === "DIVIDEND") {
      if (!data.ticker)
        ctx.addIssue({ code: "custom", path: ["ticker"], message: "Required for DIVIDEND" });
    }
  });

const BulkCreateSchema = z.object({
  rows: z.array(CreateTransactionSchema).min(1).max(500),
});

type RouteParams = { params: Promise<{ id: string }> };

function serializeRow(row: unknown): unknown {
  return JSON.parse(
    JSON.stringify(row, (_, v) =>
      typeof v === "bigint" ? v.toString() : v instanceof Prisma.Decimal ? v.toString() : v,
    ),
  );
}

async function canWrite(depotId: string, userId: string): Promise<boolean> {
  const depot = await prisma.depot.findFirst({
    where: {
      id: depotId,
      OR: [{ ownerId: userId }, { shares: { some: { userId, accessLevel: "write" } } }],
    },
    select: { id: true },
  });
  return depot !== null;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const writable = await canWrite(id, session.user.id);
  if (!writable) {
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

  const result = BulkCreateSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({
        error: "Validation failed",
        details: result.error.flatten(),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const { rows } = result.data;

  // Upsert Stock FK for all ticker rows (BUY/SELL/DIVIDEND)
  const tickers = [...new Set(rows.filter((r) => r.ticker).map((r) => r.ticker!))];
  await Promise.all(
    tickers.map((ticker) =>
      prisma.stock.upsert({ where: { ticker }, create: { ticker }, update: {} }),
    ),
  );

  // Atomic bulk write — all rows or none
  const created = await prisma.$transaction(
    rows.map((r) =>
      prisma.transaction.create({
        data: {
          depotId: id,
          ticker: r.ticker ?? null,
          type: r.type,
          date: new Date(r.date + "T00:00:00.000Z"),
          quantity: r.quantity != null ? new Prisma.Decimal(r.quantity) : null,
          price: new Prisma.Decimal(r.price),
          fees: new Prisma.Decimal(r.fees),
          currency: r.currency,
          fxRate: new Prisma.Decimal(1),
          notes: r.notes ?? null,
        },
      }),
    ),
  );

  return new Response(
    JSON.stringify({ created: created.length, rows: created.map(serializeRow) }),
    { status: 201, headers: { "Content-Type": "application/json" } },
  );
}
