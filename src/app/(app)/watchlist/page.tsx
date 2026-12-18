import { WatchlistClient } from "@/components/watchlist-client";
import { type WatchlistRow } from "@/components/watchlist-table";
import { computeHoldings } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getCachedQuoteSWR } from "@/lib/stock/service";
import { loadStockRows } from "@/lib/stock/stock-rows";

export default async function WatchlistPage() {
  const user = await requireUser();

  // Load watchlist entries with nested stock info and tags
  const entries = await prisma.watchlistEntry.findMany({
    where: { userId: user.id },
    include: {
      stock: { select: { name: true, currency: true } },
      tags: { include: { tag: { select: { id: true, name: true, color: true } } } },
    },
    orderBy: { addedAt: "asc" },
  });

  const tickers = entries.map((e) => e.ticker);

  // Batched for all entries, never one call per row
  const [stockRow, quotes] = await Promise.all([
    loadStockRows(tickers),
    Promise.all(tickers.map((t) => getCachedQuoteSWR(t))),
  ]);
  const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

  const rows: WatchlistRow[] = entries.map((e) => {
    const stock = stockRow(e.ticker);
    const q = quoteMap.get(e.ticker) ?? null;
    return {
      id: e.id,
      ticker: e.ticker,
      name: e.stock?.name ?? null,
      tags: e.tags.map((wt) => ({ id: wt.tag.id, name: wt.tag.name, color: wt.tag.color ?? null })),
      currentPrice: q?.price != null ? String(q.price) : null,
      currency: q?.currency ?? e.stock?.currency ?? null,
      peRatio: stock.peRatio,
      dividendYield: stock.dividendYield,
      sparklineData: stock.sparklineData,
    };
  });

  // Query owned tickers across user's depots for "In Depot" badge
  const ownedTransactions = await prisma.transaction.findMany({
    where: { depot: { ownerId: user.id } },
    select: { ticker: true, type: true, quantity: true, price: true, fees: true },
    orderBy: { date: "asc" },
  });
  const ownedHoldings = computeHoldings(ownedTransactions);
  const ownedTickers = [...ownedHoldings.entries()]
    .filter(([, h]) => h.quantity.greaterThan(0))
    .map(([ticker]) => ticker);

  // Load all user tags for tag filter strip and tag assignment UI
  const allTags = await prisma.tag.findMany({
    where: { userId: user.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, color: true },
  });

  return (
    <div className="space-y-4 p-4 md:space-y-6 md:p-6">
      <WatchlistClient initialRows={rows} initialAllTags={allTags} ownedTickers={ownedTickers} />
    </div>
  );
}
