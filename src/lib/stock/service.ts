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

import { after } from 'next/server';
import {
  isPriceStale,
  isFundamentalsStale,
  readLatestPrice,
  readFundamentals,
  writePriceCache,
  writeFundamentalsCache,
} from './cache';
import { yahooProvider } from './yahoo-provider';
import { finnhubProvider } from './finnhub-provider';
import type { StockFundamentals, StockQuote } from './provider';

// ─── getCachedQuote ───────────────────────────────────────────────────────────

/**
 * getCachedQuote — returns the latest StockQuote for ticker, from cache if fresh.
 * Returns null if both providers fail. Never throws.
 */
export async function getCachedQuote(ticker: string): Promise<StockQuote | null> {
  // Cache hit — serve from DB without calling any provider
  const stale = await isPriceStale(ticker);
  if (!stale) {
    return readLatestPrice(ticker) as Promise<StockQuote | null>;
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
export async function getCachedFundamentals(
  ticker: string
): Promise<StockFundamentals | null> {
  // Cache hit
  const stale = await isFundamentalsStale(ticker);
  if (!stale) {
    return readFundamentals(ticker) as Promise<StockFundamentals | null>;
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
  const cached = (await readLatestPrice(ticker)) as StockQuote | null;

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

async function fetchFundamentalsWithFallback(
  ticker: string
): Promise<StockFundamentals | null> {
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
