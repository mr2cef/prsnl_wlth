import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedQuoteSWR } from "@/lib/stock/service";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { type WatchlistRow } from "@/components/watchlist-table";
import { WatchlistClient } from "@/components/watchlist-client";
import { computeHoldings } from "@/lib/holdings";

export default async function WatchlistPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  // Load watchlist entries with nested stock info and tags
  const entries = await prisma.watchlistEntry.findMany({
    where: { userId: session.user.id },
    include: {
      stock: { select: { name: true, currency: true } },
      tags: { include: { tag: { select: { id: true, name: true, color: true } } } },
    },
    orderBy: { addedAt: "asc" },
  });

  const tickers = entries.map((e) => e.ticker);

  // Batch-fetch fundamentals + quotes + 30-day price history in parallel (never per-entry calls)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [fundamentalsRows, quotes, priceHistoryRows] = await Promise.all([
    prisma.fundamentalsCache.findMany({
      where: { ticker: { in: tickers } },
      select: { ticker: true, peRatio: true, dividendYield: true },
    }),
    Promise.all(tickers.map((t) => getCachedQuoteSWR(t))),
    prisma.priceCache.findMany({
      where: {
        ticker: { in: tickers },
        date: { gte: thirtyDaysAgo },
      },
      select: { ticker: true, close: true },  // omit date — not needed client-side
      orderBy: { date: "asc" },               // chronological for left-to-right sparkline
    }),
  ]);

  const fundamentalsMap = new Map(fundamentalsRows.map((r) => [r.ticker, r]));
  const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

  // Group price history by ticker; .toNumber() REQUIRED — Decimal cannot cross RSC boundary
  const sparklineMap = new Map<string, Array<{ close: number }>>();
  for (const row of priceHistoryRows) {
    if (row.close == null) continue;
    const arr = sparklineMap.get(row.ticker) ?? [];
    arr.push({ close: row.close.toNumber() });
    sparklineMap.set(row.ticker, arr);
  }

  // Serialize for RSC boundary — Decimal objects CANNOT cross the boundary
  const rows: WatchlistRow[] = entries.map((e) => {
    const f = fundamentalsMap.get(e.ticker) ?? null;
    const q = quoteMap.get(e.ticker) ?? null;
    return {
      id: e.id,
      ticker: e.ticker,
      name: e.stock?.name ?? null,
      tags: e.tags.map((wt) => ({ id: wt.tag.id, name: wt.tag.name, color: wt.tag.color ?? null })),
      currentPrice: q?.price != null ? String(q.price) : null,
      currency: q?.currency ?? e.stock?.currency ?? null,
      peRatio: f?.peRatio?.toFixed(2) ?? null,
      dividendYield: f?.dividendYield?.toFixed(6) ?? null,
      sparklineData: sparklineMap.get(e.ticker) ?? [],  // empty array = no history
    };
  });

  // Query owned tickers across user's depots for "In Depot" badge
  const ownedTransactions = await prisma.transaction.findMany({
    where: { depot: { ownerId: session.user.id } },
    select: { ticker: true, type: true, quantity: true, price: true, fees: true },
    orderBy: { date: "asc" },
  });
  const ownedHoldings = computeHoldings(ownedTransactions);
  const ownedTickers = [...ownedHoldings.entries()]
    .filter(([, h]) => h.quantity.greaterThan(0))
    .map(([ticker]) => ticker);

  // Load all user tags for tag filter strip and tag assignment UI
  const allTags = await prisma.tag.findMany({
    where: { userId: session.user.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, color: true },
  });

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <WatchlistClient initialRows={rows} initialAllTags={allTags} ownedTickers={ownedTickers} />
    </div>
  );
}
