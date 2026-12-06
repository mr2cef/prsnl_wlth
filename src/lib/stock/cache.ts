/**
 * DB cache helpers for PriceCache and FundamentalsCache.
 *
 * TTL asymmetry (important — documented in RESEARCH.md):
 * - PriceCache:        uses `date` field for TTL (date-series table; query most recent entry)
 * - FundamentalsCache: uses `fetchedAt` field for TTL (single "latest" record per ticker)
 *
 * FK constraint: Both cache tables FK to Stock.ticker.
 * Always upsert Stock first before writing either cache table.
 */

import { prisma } from "@/lib/prisma";

import type { StockFundamentals, StockQuote } from "./provider";

// ─── TTL constants ────────────────────────────────────────────────────────────

const PRICE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const FUNDAMENTALS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ─── Staleness checks ─────────────────────────────────────────────────────────

/**
 * isPriceStale — true if no PriceCache entry for ticker OR most recent `date` is older than 24h.
 * Uses `date` field (date-series table; query most-recent entry ordered by date desc).
 */
export async function isPriceStale(ticker: string): Promise<boolean> {
  const row = await prisma.priceCache.findFirst({
    where: { ticker },
    orderBy: { date: "desc" },
    select: { date: true },
  });
  if (!row) return true;
  return Date.now() - new Date(row.date).getTime() > PRICE_TTL_MS;
}

/**
 * isFundamentalsStale — true if no FundamentalsCache entry OR `fetchedAt` older than 7 days.
 * Uses `fetchedAt` field (single record per ticker — no date series).
 */
export async function isFundamentalsStale(ticker: string): Promise<boolean> {
  const row = await prisma.fundamentalsCache.findUnique({
    where: { ticker },
    select: { fetchedAt: true },
  });
  if (!row) return true;
  return Date.now() - new Date(row.fetchedAt).getTime() > FUNDAMENTALS_TTL_MS;
}

// ─── Write helpers ────────────────────────────────────────────────────────────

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

  // A price without a known currency (Finnhub gives none) would be converted with the
  // wrong rate later; fall back to the stock's currency, else do not cache it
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
}

/**
 * writeFundamentalsCache — upsert Stock (FK) then upsert FundamentalsCache.
 * Sets fetchedAt = now().
 */
export async function writeFundamentalsCache(
  ticker: string,
  fundamentals: StockFundamentals,
): Promise<void> {
  // Upsert parent Stock row to satisfy FK constraint
  // Write sector/industry when available — use ?? undefined so null values do not
  // overwrite previously stored non-null values (Prisma treats undefined as "skip field").
  await prisma.stock.upsert({
    where: { ticker },
    create: {
      ticker,
      sector: fundamentals.sector ?? undefined,
      industry: fundamentals.industry ?? undefined,
    },
    update: {
      sector: fundamentals.sector ?? undefined,
      industry: fundamentals.industry ?? undefined,
    },
  });

  const fetchedAt = new Date();

  await prisma.fundamentalsCache.upsert({
    where: { ticker },
    create: {
      ticker,
      peRatio: fundamentals.peRatio,
      pbRatio: fundamentals.pbRatio,
      evEbitda: fundamentals.evEbitda,
      debtEquity: fundamentals.debtEquity,
      dividendYield: fundamentals.dividendYield,
      eps: fundamentals.eps,
      revenue: fundamentals.revenue,
      freeCashFlow: fundamentals.freeCashFlow,
      marketCap: fundamentals.marketCap,
      sharesOutstanding: fundamentals.sharesOutstanding,
      totalDebt: fundamentals.totalDebt,
      totalCash: fundamentals.totalCash,
      description: fundamentals.description,
      fetchedAt,
    },
    update: {
      peRatio: fundamentals.peRatio,
      pbRatio: fundamentals.pbRatio,
      evEbitda: fundamentals.evEbitda,
      debtEquity: fundamentals.debtEquity,
      dividendYield: fundamentals.dividendYield,
      eps: fundamentals.eps,
      revenue: fundamentals.revenue,
      freeCashFlow: fundamentals.freeCashFlow,
      marketCap: fundamentals.marketCap,
      sharesOutstanding: fundamentals.sharesOutstanding,
      totalDebt: fundamentals.totalDebt,
      totalCash: fundamentals.totalCash,
      description: fundamentals.description,
      fetchedAt,
    },
  });
}

// ─── Read helpers ─────────────────────────────────────────────────────────────

/**
 * readLatestPrice — returns the most recent PriceCache row for ticker, or null.
 */
export async function readLatestPrice(ticker: string) {
  return prisma.priceCache.findFirst({
    where: { ticker },
    orderBy: { date: "desc" },
  });
}

/**
 * readFundamentals — returns the FundamentalsCache row for ticker, or null.
 */
export async function readFundamentals(ticker: string) {
  return prisma.fundamentalsCache.findUnique({
    where: { ticker },
  });
}
