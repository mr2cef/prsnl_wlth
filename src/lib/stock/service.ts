/**
 * Cache-first service layer for stock data.
 *
 * Public API:
 * - getCachedQuote(ticker): StockQuote | null
 * - getCachedFundamentals(ticker): StockFundamentals | null
 *
 * Pattern: check staleness → serve from cache if fresh → else fetch (yahoo first,
 * finnhub on throw) → write to cache → return. Never throws to caller.
 */

import { after } from "next/server";

import {
  isPriceStale,
  isFundamentalsStale,
  readLatestPrice,
  readFundamentals,
  writePriceCache,
  writeFundamentalsCache,
} from "./cache";
import { finnhubProvider } from "./finnhub-provider";
import type { StockFundamentals, StockQuote } from "./provider";
import { yahooProvider } from "./yahoo-provider";

// Maps a PriceCache DB row to StockQuote. PriceCache stores price as `close`
// (date-series schema); StockQuote exposes it as `price`.
function priceCacheToQuote(row: Awaited<ReturnType<typeof readLatestPrice>>): StockQuote | null {
  if (!row) return null;
  return {
    ticker: row.ticker,
    price: row.close != null ? row.close.toNumber() : null,
    currency: row.currency,
    name: null,
    exchange: null,
    marketState: null,
  };
}

// ─── getCachedQuote ───────────────────────────────────────────────────────────

/**
 * getCachedQuote — returns the latest StockQuote for ticker, from cache if fresh.
 * Returns null if both providers fail. Never throws.
 */
/** The cache stores ratios as Decimal; callers and JSON expect plain numbers. */
function fundamentalsCacheToFundamentals(
  row: Awaited<ReturnType<typeof readFundamentals>>,
): StockFundamentals | null {
  if (!row) return null;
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

export async function getCachedQuote(ticker: string): Promise<StockQuote | null> {
  // Cache hit — serve from DB without calling any provider
  const stale = await isPriceStale(ticker);
  if (!stale) {
    return priceCacheToQuote(await readLatestPrice(ticker));
  }

  // Cache miss — fetch from providers (yahoo first, finnhub fallback)
  const result = await fetchQuoteWithFallback(ticker);
  if (result !== null) {
    await writePriceCache(ticker, result);
  }
  return result;
}

/**
 * getCachedFundamentals — returns the latest StockFundamentals for ticker, from cache if fresh.
 * Returns null if both providers fail. Never throws.
 */
export async function getCachedFundamentals(ticker: string): Promise<StockFundamentals | null> {
  // Cache hit
  const stale = await isFundamentalsStale(ticker);
  if (!stale) {
    return fundamentalsCacheToFundamentals(await readFundamentals(ticker));
  }

  // Cache miss — fetch from providers
  const result = await fetchFundamentalsWithFallback(ticker);
  if (result !== null) {
    await writeFundamentalsCache(ticker, result);
  }
  return result;
}

/**
 * getCachedQuoteSWR — stale-while-revalidate variant.
 * Always returns cached value immediately (even if >24h stale).
 * If stale, schedules background refresh via after() so next render is fresh.
 * Returns null only for never-cached tickers.
 * Never blocks on live API calls — safe for RSC page render paths.
 */
export async function getCachedQuoteSWR(ticker: string): Promise<StockQuote | null> {
  const stale = await isPriceStale(ticker);
  const cached = priceCacheToQuote(await readLatestPrice(ticker));

  if (stale) {
    after(async () => {
      const result = await fetchQuoteWithFallback(ticker);
      if (result !== null) {
        await writePriceCache(ticker, result);
      }
    });
  }

  return cached; // null if never cached; last known value if stale
}

/**
 * warmTickerCache — synchronously primes both price and fundamentals caches.
 * Used by POST routes when a ticker has never been cached before.
 * Runs both fetches in parallel (~300ms total). Callers await this before
 * returning the 201 response so the data is ready when the UI polls.
 * Never throws — provider failures are swallowed (same as getCachedQuote).
 */
export async function warmTickerCache(ticker: string): Promise<void> {
  await Promise.all([
    (async () => {
      const quote = await fetchQuoteWithFallback(ticker);
      if (quote !== null) await writePriceCache(ticker, quote);
    })(),
    (async () => {
      const fundamentals = await fetchFundamentalsWithFallback(ticker);
      if (fundamentals !== null) await writeFundamentalsCache(ticker, fundamentals);
    })(),
  ]);
}

/**
 * For a ticker the user just added: if it was never cached, warm synchronously so
 * the data is there when the UI polls; otherwise refresh in the background.
 */
export async function warmTickerCacheOnAdd(ticker: string): Promise<void> {
  if ((await readLatestPrice(ticker)) === null) {
    await warmTickerCache(ticker);
  } else {
    after(() => warmTickerCache(ticker));
  }
}

// ─── Internal fetch helpers ───────────────────────────────────────────────────

async function fetchQuoteWithFallback(ticker: string): Promise<StockQuote | null> {
  try {
    const result = await yahooProvider.getQuote(ticker);
    if (result !== null) return result;
  } catch {
    // Yahoo failed — fall through to Finnhub
  }

  try {
    return await finnhubProvider.getQuote(ticker);
  } catch {
    return null;
  }
}

async function fetchFundamentalsWithFallback(ticker: string): Promise<StockFundamentals | null> {
  try {
    const result = await yahooProvider.getFundamentals(ticker);
    if (result !== null) return result;
  } catch {
    // Yahoo failed — fall through to Finnhub
  }

  try {
    return await finnhubProvider.getFundamentals(ticker);
  } catch {
    return null;
  }
}
