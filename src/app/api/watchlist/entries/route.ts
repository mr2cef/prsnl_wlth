import { type NextRequest, after } from "next/server";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readLatestPrice } from "@/lib/stock/cache";
import { warmTickerCache } from "@/lib/stock/service";

// Zod v4: .toUpperCase() dropped from ZodString — use .transform() instead
const AddEntrySchema = z.object({
  ticker: z
    .string()
    .min(1)
    .max(20)
    .transform((s) => s.toUpperCase().trim()),
});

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

  const result = AddEntrySchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({ error: "Validation failed", details: result.error.flatten() }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const { ticker } = result.data;

  // Upsert Stock FK before creating the watchlist entry (FK constraint)
  await prisma.stock.upsert({
    where: { ticker },
    create: { ticker },
    update: {},
  });

  try {
    const entry = await prisma.watchlistEntry.create({
      data: { userId: session.user.id, ticker },
      include: { stock: { select: { name: true, currency: true } } },
    });
    // Cache warming — ticker is always present for watchlist entries
    const existingCache = await readLatestPrice(ticker);
    if (existingCache === null) {
      // Never cached — warm synchronously so data is ready when UI polls after add
      await warmTickerCache(ticker);
    } else {
      // Cached but stale — background warm, no latency cost on POST
      after(async () => {
        await warmTickerCache(ticker);
      });
    }

    return new Response(
      JSON.stringify({
        id: entry.id,
        ticker: entry.ticker,
        name: entry.stock?.name ?? null,
        currency: entry.stock?.currency ?? null,
      }),
      {
        status: 201,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code: string }).code === "P2002"
    ) {
      return new Response(JSON.stringify({ error: "Already in watchlist" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw error;
  }
}
