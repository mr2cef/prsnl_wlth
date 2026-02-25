import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedQuote } from "@/lib/stock/service";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { WatchlistTable, type WatchlistRow } from "@/components/watchlist-table";

export default async function WatchlistPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  // Load watchlist entries with nested stock info and tags
  const entries = await prisma.watchlistEntry.findMany({
    where: { userId: session.user.id },
    include: {
      stock: { select: { name: true, currency: true } },
      tags: { include: { tag: { select: { id: true, name: true } } } },
    },
    orderBy: { addedAt: "asc" },
  });

  const tickers = entries.map((e) => e.ticker);

  // Batch-fetch fundamentals + quotes in parallel (never per-entry calls)
  const [fundamentalsRows, quotes] = await Promise.all([
    prisma.fundamentalsCache.findMany({
      where: { ticker: { in: tickers } },
      select: { ticker: true, peRatio: true, dividendYield: true },
    }),
    Promise.all(tickers.map((t) => getCachedQuote(t))),
  ]);

  const fundamentalsMap = new Map(fundamentalsRows.map((r) => [r.ticker, r]));
  const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

  // Serialize for RSC boundary — Decimal objects CANNOT cross the boundary
  const rows: WatchlistRow[] = entries.map((e) => {
    const f = fundamentalsMap.get(e.ticker) ?? null;
    const q = quoteMap.get(e.ticker) ?? null;
    return {
      id: e.id,
      ticker: e.ticker,
      name: e.stock?.name ?? null,
      tags: e.tags.map((wt) => ({ id: wt.tag.id, name: wt.tag.name })),
      currentPrice: q?.price != null ? String(q.price) : null,
      currency: q?.currency ?? e.stock?.currency ?? null,
      peRatio: f?.peRatio?.toFixed(2) ?? null,
      dividendYield: f?.dividendYield?.toFixed(6) ?? null,
    };
  });

  // Load all user tags for tag filter strip and tag assignment UI
  const allTags = await prisma.tag.findMany({
    where: { userId: session.user.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Watchlist</h1>
        <button
          className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors"
          disabled
        >
          Add Stock
        </button>
      </div>

      {rows.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-lg font-medium">Your watchlist is empty.</p>
          <p className="text-sm mt-1">Add stocks to track them here.</p>
        </div>
      )}

      <WatchlistTable rows={rows} allTags={allTags} />
    </div>
  );
}
