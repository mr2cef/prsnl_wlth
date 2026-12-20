import { discardSnapshots } from "@/lib/depot-snapshot";
import { prisma } from "@/lib/prisma";
import { ensureStocks } from "@/lib/transactions";

import { majorCurrency, toMajorUnit } from "./minor-unit";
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
 * Loads daily prices from Yahoo into PriceCache and returns the closes with their currency.
 * The currency comes from Yahoo, so prices of non-USD listings are labelled correctly.
 */
export async function backfillPrices(
  ticker: string,
  from: Date,
  to: Date,
): Promise<Array<{ date: Date; close: number; currency: string }>> {
  const { meta, quotes } = await yahoo.chart(ticker, {
    period1: from,
    period2: to,
    interval: "1d",
  });
  if (quotes.length === 0) return [];

  // London quotes in pence: store pounds so FX lookups find the currency
  const currency = majorCurrency(meta.currency);
  const major = (v: number | null | undefined) => toMajorUnit(v ?? null, meta.currency).price;
  const rows = quotes.map((q) => ({
    date: q.date,
    open: major(q.open),
    high: major(q.high),
    low: major(q.low),
    close: major(q.close),
    volume: q.volume ?? null,
    currency,
  }));

  // Only a close that is new or different outdates stored timelines, not a re-download
  const closeKey = (close: number | null, cur: string) => `${close}|${cur}`;
  const known = new Map(
    (await readCachedPrices(ticker, from, to)).map((r) => [
      r.date.getTime(),
      closeKey(r.close?.toNumber() ?? null, r.currency),
    ]),
  );
  const firstChange = rows.find((r) => known.get(r.date.getTime()) !== closeKey(r.close, currency));

  await ensureStocks([ticker]);
  await prisma.$transaction(
    rows.map(({ date, ...prices }) =>
      prisma.priceCache.upsert({
        where: { ticker_date: { ticker, date } },
        create: { ticker, date, ...prices },
        update: prices,
      }),
    ),
  );
  if (firstChange) {
    await discardSnapshots({ transactions: { some: { ticker } } }, firstChange.date);
  }
  return rows.flatMap((r) => (r.close != null ? [{ date: r.date, close: r.close, currency }] : []));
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
