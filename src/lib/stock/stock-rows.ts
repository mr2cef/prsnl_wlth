import { subDays } from "date-fns";

import { prisma } from "@/lib/prisma";

import { fundamentalsStale } from "./cache";
import { refreshFundamentalsLater } from "./service";

/** Cached KPIs as fixed-point strings and the last 30 closes, for tables of many stocks. */
export interface StockRowData {
  peRatio: string | null;
  pbRatio: string | null;
  /** Fraction (0.023456); tables show it as a percentage. */
  dividendYield: string | null;
  debtEquity: string | null;
  evEbitda: string | null;
  /** Oldest first; empty without history. */
  sparklineData: Array<{ close: number }>;
}

const SPARKLINE_DAYS = 30;

const EMPTY: StockRowData = {
  peRatio: null,
  pbRatio: null,
  dividendYield: null,
  debtEquity: null,
  evEbitda: null,
  sparklineData: [],
};

/**
 * KPIs and sparkline per ticker in two queries, never one per row. Schedules a background
 * refresh of missing or stale KPIs.
 * Returns a lookup; a ticker without cached data gets nulls and an empty sparkline.
 */
export async function loadStockRows(tickers: string[]): Promise<(ticker: string) => StockRowData> {
  const [fundamentals, closes] = await Promise.all([
    prisma.fundamentalsCache.findMany({
      where: { ticker: { in: tickers } },
      select: {
        ticker: true,
        peRatio: true,
        pbRatio: true,
        dividendYield: true,
        debtEquity: true,
        evEbitda: true,
        fetchedAt: true,
      },
    }),
    prisma.priceCache.findMany({
      where: { ticker: { in: tickers }, date: { gte: subDays(new Date(), SPARKLINE_DAYS) } },
      select: { ticker: true, close: true },
      orderBy: { date: "asc" },
    }),
  ]);

  const rows = new Map(
    tickers.map((t): [string, StockRowData] => [t, { ...EMPTY, sparklineData: [] }]),
  );
  for (const f of fundamentals) {
    const row = rows.get(f.ticker);
    if (!row) continue;
    row.peRatio = f.peRatio?.toFixed(2) ?? null;
    row.pbRatio = f.pbRatio?.toFixed(2) ?? null;
    row.dividendYield = f.dividendYield?.toFixed(6) ?? null;
    row.debtEquity = f.debtEquity?.toFixed(2) ?? null;
    row.evEbitda = f.evEbitda?.toFixed(2) ?? null;
  }
  // Missing or old fundamentals are fetched after the response, for the next visit
  const fetchedAt = new Map(fundamentals.map((f) => [f.ticker, f.fetchedAt]));
  refreshFundamentalsLater(tickers.filter((t) => fundamentalsStale(fetchedAt.get(t))));

  // Decimal cannot cross the RSC boundary; a sparkline only needs the shape
  for (const c of closes) {
    if (c.close != null) rows.get(c.ticker)?.sparklineData.push({ close: c.close.toNumber() });
  }
  return (ticker) => rows.get(ticker) ?? { ...EMPTY, sparklineData: [] };
}
