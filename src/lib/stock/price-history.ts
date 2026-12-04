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

async function backfillFromYahoo(ticker: string, from: Date, to: Date): Promise<void> {
  const historical = await yahoo.historical(ticker, { period1: from, period2: to, interval: "1d" });
  if (historical.length === 0) return;

  await ensureStocks([ticker]);
  const stock = await prisma.stock.findUnique({ where: { ticker }, select: { currency: true } });

  await prisma.$transaction(
    historical.map((h) => {
      const prices = {
        open: h.open ?? null,
        high: h.high ?? null,
        low: h.low ?? null,
        close: h.close ?? null,
        volume: h.volume ?? null,
      };
      return prisma.priceCache.upsert({
        where: { ticker_date: { ticker, date: h.date } },
        create: { ticker, date: h.date, ...prices, currency: stock?.currency ?? "USD" },
        update: prices,
      });
    }),
  );
}

/** Daily closes for a ticker, loading missing history from Yahoo on demand. */
export async function getPriceHistory(ticker: string, from: Date, to: Date): Promise<PriceHistory> {
  let rows = await readCachedPrices(ticker, from, to);

  const calendarDays = Math.ceil((to.getTime() - from.getTime()) / MS_PER_DAY);
  const expectedTradingDays = Math.floor(calendarDays * TRADING_DAYS_PER_CALENDAR_DAY);
  if (rows.length < Math.max(1, Math.floor(expectedTradingDays * MIN_COVERAGE))) {
    try {
      await backfillFromYahoo(ticker, from, to);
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
