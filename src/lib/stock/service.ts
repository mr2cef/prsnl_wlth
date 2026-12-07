/**
 * Stock data from the cache, refreshed from the providers when stale: Yahoo first,
 * Finnhub when Yahoo has nothing or fails. Never throws to the caller.
 */

import { after } from "next/server";

import {
  readCachedFundamentals,
  readCachedQuote,
  writeFundamentalsCache,
  writePriceCache,
} from "./cache";
import { finnhubProvider } from "./finnhub-provider";
import type { StockFundamentals, StockProvider, StockQuote } from "./provider";
import { yahooProvider } from "./yahoo-provider";

const PROVIDERS: StockProvider[] = [yahooProvider, finnhubProvider];

/** The first non-null result across the providers; a failing provider counts as none. */
async function fromProviders<T>(fetch: (p: StockProvider) => Promise<T | null>) {
  for (const provider of PROVIDERS) {
    try {
      const result = await fetch(provider);
      if (result !== null) return result;
    } catch {
      // Try the next provider
    }
  }
  return null;
}

/** Fetches a fresh quote and caches it; null if no provider has one. */
async function refreshQuote(ticker: string): Promise<StockQuote | null> {
  const quote = await fromProviders((p) => p.getQuote(ticker));
  if (quote !== null) await writePriceCache(ticker, quote);
  return quote;
}

/** Fetches fresh fundamentals and caches them; null if no provider has them. */
async function refreshFundamentals(ticker: string): Promise<StockFundamentals | null> {
  const fundamentals = await fromProviders((p) => p.getFundamentals(ticker));
  if (fundamentals !== null) await writeFundamentalsCache(ticker, fundamentals);
  return fundamentals;
}

/** The cached quote, or a fresh one when the cache is stale. Waits for the providers. */
export async function getCachedQuote(ticker: string): Promise<StockQuote | null> {
  const { quote, stale } = await readCachedQuote(ticker);
  return stale ? refreshQuote(ticker) : quote;
}

/** The cached fundamentals, or fresh ones when the cache is stale. Waits for the providers. */
export async function getCachedFundamentals(ticker: string): Promise<StockFundamentals | null> {
  const { fundamentals, stale } = await readCachedFundamentals(ticker);
  return stale ? refreshFundamentals(ticker) : fundamentals;
}

/**
 * Stale-while-revalidate: the cached quote at once, even if stale, with a refresh after
 * the response. Never waits for a provider, so page renders do not block.
 * Null only for a ticker that was never cached.
 */
export async function getCachedQuoteSWR(ticker: string): Promise<StockQuote | null> {
  const { quote, stale } = await readCachedQuote(ticker);
  if (stale) after(() => refreshQuote(ticker));
  return quote;
}

/** Refreshes quote and fundamentals of a ticker in parallel. */
async function warmTickerCache(ticker: string): Promise<void> {
  await Promise.all([refreshQuote(ticker), refreshFundamentals(ticker)]);
}

/**
 * For a ticker the user just added: if it was never cached, warm synchronously so
 * the data is there when the UI polls; otherwise refresh in the background.
 */
export async function warmTickerCacheOnAdd(ticker: string): Promise<void> {
  const { quote } = await readCachedQuote(ticker);
  if (quote === null) await warmTickerCache(ticker);
  else after(() => warmTickerCache(ticker));
}
