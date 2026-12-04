import { prisma } from "@/lib/prisma";
import { ensureStocks } from "@/lib/transactions";

import { yahoo } from "./yahoo-client";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const TRADING_DAYS_PER_CALENDAR_DAY = 252 / 365;
/** Backfill from Yahoo when the cache holds less than this share of the expected trading days. */
const MIN_COVERAGE = 0.5;

export interface PriceHistory {
  currency: string | null;
  data: Array<{ date: string; close: number | null; volume: number | null }>;
}

function readCachedPrices(ticker: string, from: Date, to: Date) {
  return prisma.priceCache.findMany({
    where: { ticker, date: { gte: from, lte: to } },
    orderBy: { date: "asc" },
    select: { date: true, close: true, volume: true, currency: true },
  });
}

/** True when the cache holds too few prices for the range and Yahoo should be asked. */
export function needsBackfill(cachedDays: number, from: Date, to: Date): boolean {
  const calendarDays = Math.ceil((to.getTime() - from.getTime()) / MS_PER_DAY);
  const expectedTradingDays = Math.floor(calendarDays * TRADING_DAYS_PER_CALENDAR_DAY);
  return cachedDays < Math.max(1, Math.floor(expectedTradingDays * MIN_COVERAGE));
}

/**
 * Loads daily prices from Yahoo into PriceCache and returns the closes.
 * The currency comes from Yahoo, so prices of non-USD listings are labelled correctly.
 */
export async function backfillPrices(
  ticker: string,
  from: Date,
  to: Date,
): Promise<Array<{ date: Date; close: number }>> {
  const { meta, quotes } = await yahoo.chart(ticker, {
    period1: from,
    period2: to,
    interval: "1d",
  });
  if (quotes.length === 0) return [];

  await ensureStocks([ticker]);
  await prisma.$transaction(
    quotes.map((q) => {
      const prices = {
        open: q.open ?? null,
        high: q.high ?? null,
        low: q.low ?? null,
        close: q.close ?? null,
        volume: q.volume ?? null,
        currency: meta.currency,
      };
      return prisma.priceCache.upsert({
        where: { ticker_date: { ticker, date: q.date } },
        create: { ticker, date: q.date, ...prices },
        update: prices,
      });
    }),
  );
  return quotes.flatMap((q) => (q.close != null ? [{ date: q.date, close: q.close }] : []));
}

/** Daily closes for a ticker, loading missing history from Yahoo on demand. */
export async function getPriceHistory(ticker: string, from: Date, to: Date): Promise<PriceHistory> {
  let rows = await readCachedPrices(ticker, from, to);

  if (needsBackfill(rows.length, from, to)) {
    try {
      await backfillPrices(ticker, from, to);
      rows = await readCachedPrices(ticker, from, to);
    } catch (err) {
      // Not fatal: return what the cache has
      console.error(`[price-history] backfill failed for ${ticker}:`, err);
    }
  }

  return {
    currency: rows[0]?.currency ?? null,
    data: rows.map((r) => ({
      date: r.date.toISOString().slice(0, 10),
      close: r.close?.toNumber() ?? null,
      volume: r.volume ?? null,
    })),
  };
}
