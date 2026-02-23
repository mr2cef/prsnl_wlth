import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@/generated/prisma/client';

// Zod v4: .toUpperCase() dropped from ZodString — use .transform() instead
const CreateTransactionSchema = z.object({
  ticker: z.string().min(1).max(20).transform(s => s.toUpperCase().trim()),
  type: z.enum(['BUY', 'SELL']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  quantity: z.coerce.number().positive(),
  price: z.coerce.number().positive(),
  fees: z.coerce.number().min(0).default(0),
  currency: z.string().length(3).transform(s => s.toUpperCase()),
  notes: z.string().max(500).optional(),
});

type RouteParams = { params: Promise<{ id: string }> };

// Serialize Decimal and BigInt fields so they are not silently dropped by JSON.stringify
function serializeRow(row: unknown): unknown {
  return JSON.parse(
    JSON.stringify(row, (_, v) =>
      typeof v === 'bigint'
        ? v.toString()
        : v instanceof Prisma.Decimal
        ? v.toString()
        : v
    )
  );
}

async function canWrite(depotId: string, userId: string): Promise<boolean> {
  const depot = await prisma.depot.findFirst({
    where: {
      id: depotId,
      OR: [
        { ownerId: userId },
        { shares: { some: { userId, accessLevel: 'write' } } },
      ],
    },
    select: { id: true },
  });
  return depot !== null;
}

async function canRead(depotId: string, userId: string): Promise<boolean> {
  const depot = await prisma.depot.findFirst({
    where: {
      id: depotId,
      OR: [
        { ownerId: userId },
        { isPublic: true },
        { shares: { some: { userId } } },
      ],
    },
    select: { id: true },
  });
  return depot !== null;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params; // Next.js 16: params is a Promise

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const readable = await canRead(id, session.user.id);
  if (!readable) {
    // 404 — never reveal whether depot exists (privacy-correct 404 pattern)
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const transactions = await prisma.transaction.findMany({
    where: { depotId: id },
    orderBy: { date: 'asc' },
  });

  return new Response(JSON.stringify(transactions.map(serializeRow)), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params; // Next.js 16: params is a Promise

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const writable = await canWrite(id, session.user.id);
  if (!writable) {
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const result = CreateTransactionSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({
        error: 'Validation failed',
        details: result.error.flatten(),
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const { ticker, type, date, quantity, price, fees, currency, notes } =
    result.data;

  // Upsert Stock FK before creating Transaction to avoid FK constraint error
  await prisma.stock.upsert({
    where: { ticker },
    create: { ticker },
    update: {},
  });

  const transaction = await prisma.transaction.create({
    data: {
      depotId: id,
      ticker,
      type,
      date: new Date(date + 'T00:00:00.000Z'),
      quantity: new Prisma.Decimal(quantity),
      price: new Prisma.Decimal(price),
      fees: new Prisma.Decimal(fees),
      currency,
      fxRate: new Prisma.Decimal(1), // hardcoded for Phase 3; field exists for future use
      notes: notes ?? null,
    },
  });

  return new Response(JSON.stringify(serializeRow(transaction)), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}
