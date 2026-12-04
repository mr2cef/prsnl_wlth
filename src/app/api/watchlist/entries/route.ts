import { z } from "zod";

import { conflict, isUniqueViolation } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { prisma } from "@/lib/prisma";
import { warmTickerCacheOnAdd } from "@/lib/stock/service";
import { ensureStocks } from "@/lib/transactions";

const AddEntrySchema = z.object({
  ticker: z
    .string()
    .min(1)
    .max(20)
    .transform((s) => s.toUpperCase().trim()),
});

export const POST = apiRoute(
  { body: AddEntrySchema, status: 201 },
  async ({ user, body: { ticker } }) => {
    await ensureStocks([ticker]);

    const entry = await prisma.watchlistEntry
      .create({
        data: { userId: user.id, ticker },
        include: { stock: { select: { name: true, currency: true } } },
      })
      .catch((error: unknown) => {
        throw isUniqueViolation(error) ? conflict("Already in watchlist") : error;
      });
    await warmTickerCacheOnAdd(ticker);

    return {
      id: entry.id,
      ticker: entry.ticker,
      name: entry.stock?.name ?? null,
      currency: entry.stock?.currency ?? null,
    };
  },
);
