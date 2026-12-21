/**
 * PriceCache and FundamentalsCache: reads with staleness, writes from provider data.
 * A price is fresh for a day after its date, fundamentals for a week after fetchedAt.
 * Both tables reference Stock, so writes upsert the Stock row first.
 */

import type { FundamentalsCache, PriceCache } from "@/generated/prisma/client";
import { pricesWritten } from "@/lib/depot-snapshot";
import { prisma } from "@/lib/prisma";

import type { StockFundamentals, StockQuote } from "./provider";

export const DAY_MS = 24 * 60 * 60 * 1000;
const PRICE_TTL_MS = DAY_MS;
const FUNDAMENTALS_TTL_MS = 7 * DAY_MS;

/** True without an entry, or when it is older than the TTL. */
export function isStale(at: Date | null | undefined, ttlMs: number, now = Date.now()): boolean {
  return at == null || now - at.getTime() > ttlMs;
}

/** A cached price as a quote; name, exchange and market state are not cached. */
export function toQuote(row: Pick<PriceCache, "ticker" | "close" | "currency">): StockQuote {
  return {
    ticker: row.ticker,
    price: row.close?.toNumber() ?? null,
    currency: row.currency,
    name: null,
    exchange: null,
    marketState: null,
  };
}

/** The cache stores ratios as Decimal; callers and JSON expect plain numbers. */
export function toFundamentals(row: FundamentalsCache): StockFundamentals {
  const num = (value: unknown) => (value == null ? null : Number(value));
  return {
    ticker: row.ticker,
    peRatio: num(row.peRatio),
    pbRatio: num(row.pbRatio),
    evEbitda: num(row.evEbitda),
    debtEquity: num(row.debtEquity),
    dividendYield: num(row.dividendYield),
    eps: num(row.eps),
    revenue: row.revenue,
    freeCashFlow: row.freeCashFlow,
    marketCap: row.marketCap,
    sharesOutstanding: row.sharesOutstanding,
    totalDebt: row.totalDebt,
    totalCash: row.totalCash,
    description: row.description,
    sector: null, // not cached
    industry: null,
  };
}

type QuoteRow = Pick<PriceCache, "ticker" | "date" | "close" | "currency">;
const QUOTE_COLUMNS = { ticker: true, date: true, close: true, currency: true } as const;

const cachedQuote = (row: QuoteRow | null) => ({
  quote: row && toQuote(row),
  stale: isStale(row?.date, PRICE_TTL_MS),
});

/** The latest cached quote of a ticker (null if never cached) and whether it is stale. */
export async function readCachedQuote(ticker: string) {
  return cachedQuote(
    await prisma.priceCache.findFirst({ where: { ticker }, orderBy: { date: "desc" } }),
  );
}

/** Rows this recent hold the latest quote of every ticker refreshed in the last week. */
const RECENT_QUOTE_MS = 7 * DAY_MS;

/**
 * readCachedQuote for many tickers in at most three queries, never one per ticker: the
 * recent rows cover regularly refreshed tickers; for the others the date of their
 * latest row is looked up, then those rows.
 */
export async function readCachedQuotes(tickers: string[]) {
  const latest = new Map<string, QuoteRow>();
  const keepNewest = (rows: QuoteRow[]) => {
    for (const row of rows) {
      const known = latest.get(row.ticker);
      if (!known || row.date > known.date) latest.set(row.ticker, row);
    }
  };
  keepNewest(
    await prisma.priceCache.findMany({
      where: { ticker: { in: tickers }, date: { gte: new Date(Date.now() - RECENT_QUOTE_MS) } },
      select: QUOTE_COLUMNS,
    }),
  );

  const older = tickers.filter((t) => !latest.has(t));
  if (older.length > 0) {
    const lastDates = await prisma.priceCache.groupBy({
      by: ["ticker"],
      where: { ticker: { in: older } },
      _max: { date: true },
    });
    const keys = lastDates.flatMap(({ ticker, _max }) =>
      _max.date ? [{ ticker, date: _max.date }] : [],
    );
    if (keys.length > 0) {
      keepNewest(await prisma.priceCache.findMany({ where: { OR: keys }, select: QUOTE_COLUMNS }));
    }
  }
  return new Map(tickers.map((t) => [t, cachedQuote(latest.get(t) ?? null)] as const));
}

/** Cached fundamentals of a ticker (null if never cached) and whether they are stale. */
export async function readCachedFundamentals(ticker: string) {
  const row = await readFundamentals(ticker);
  return {
    fundamentals: row && toFundamentals(row),
    stale: fundamentalsStale(row?.fetchedAt),
  };
}

/** True without fundamentals or when they are older than a week. */
export const fundamentalsStale = (fetchedAt: Date | null | undefined) =>
  isStale(fetchedAt, FUNDAMENTALS_TTL_MS);

/** The FundamentalsCache row of a ticker, or null. */
export function readFundamentals(ticker: string) {
  return prisma.fundamentalsCache.findUnique({ where: { ticker } });
}

/**
 * writePriceCache — upsert Stock (FK) then upsert PriceCache for today's date.
 *
 * Field mapping from StockQuote:
 * - close = quote.price
 * - open = null, high = null, low = null, volume = null  (single-price quote)
 * - currency = quote.currency ?? Stock.currency; skipped when neither is known
 */
export async function writePriceCache(ticker: string, quote: StockQuote): Promise<void> {
  // Upsert parent Stock row to satisfy FK constraint.
  // Write name/currency when available — omit the key entirely when null so Prisma
  // does not overwrite a previously stored non-null value.
  const stockFields = {
    ...(quote.name != null ? { name: quote.name } : {}),
    ...(quote.currency != null ? { currency: quote.currency } : {}),
  };
  const stock = await prisma.stock.upsert({
    where: { ticker },
    create: { ticker, ...stockFields },
    update: stockFields,
    select: { currency: true },
  });

  // A price without a known currency would be converted with the wrong rate later;
  // fall back to the stock's currency, else do not cache it
  const currency = quote.currency ?? stock.currency;
  if (currency == null) return;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  await prisma.priceCache.upsert({
    where: { ticker_date: { ticker, date: today } },
    create: {
      ticker,
      date: today,
      close: quote.price,
      open: null,
      high: null,
      low: null,
      volume: null,
      currency,
    },
    update: { close: quote.price, currency },
  });
  // Today's point of a reused performance timeline is outdated now
  pricesWritten();
}

/** Stores fundamentals with fetchedAt = now; sector and industry only when known. */
export async function writeFundamentalsCache(
  ticker: string,
  fundamentals: StockFundamentals,
): Promise<void> {
  const f = fundamentals;
  // undefined skips the field, so a missing sector keeps the stored one
  const stockFields = { sector: f.sector ?? undefined, industry: f.industry ?? undefined };
  await prisma.stock.upsert({
    where: { ticker },
    create: { ticker, ...stockFields },
    update: stockFields,
  });

  // Listed field by field: a spread would let a provider field without a column through
  const data = {
    peRatio: f.peRatio,
    pbRatio: f.pbRatio,
    evEbitda: f.evEbitda,
    debtEquity: f.debtEquity,
    dividendYield: f.dividendYield,
    eps: f.eps,
    revenue: f.revenue,
    freeCashFlow: f.freeCashFlow,
    marketCap: f.marketCap,
    sharesOutstanding: f.sharesOutstanding,
    totalDebt: f.totalDebt,
    totalCash: f.totalCash,
    description: f.description,
    fetchedAt: new Date(),
  };
  await prisma.fundamentalsCache.upsert({
    where: { ticker },
    create: { ticker, ...data },
    update: data,
  });
}
