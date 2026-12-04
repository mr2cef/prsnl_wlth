import { conflict, isUniqueViolation } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { AddWatchlistEntrySchema } from "@/lib/api/schemas";
import { prisma } from "@/lib/prisma";
import { warmTickerCacheOnAdd } from "@/lib/stock/service";
import { ensureStocks } from "@/lib/transactions";

export const POST = apiRoute(
  { body: AddWatchlistEntrySchema, status: 201 },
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
