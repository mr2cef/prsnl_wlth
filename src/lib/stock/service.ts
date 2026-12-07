/**
 * Stock data from the cache, refreshed from Yahoo when stale. Never throws to the
 * caller; when Yahoo has nothing, the last cached value is returned.
 */

import { after } from "next/server";

import {
  readCachedFundamentals,
  readCachedQuote,
  writeFundamentalsCache,
  writePriceCache,
} from "./cache";
import type { StockFundamentals, StockQuote } from "./provider";
import { yahooProvider } from "./yahoo-provider";

// Refreshes in flight per ticker: a page polled while the cache is stale must not
// start a new Yahoo call on every request
const refreshing = new Map<string, Promise<unknown>>();

/** Runs `refresh` once per key at a time; later callers share the running one. */
function once<T>(key: string, refresh: () => Promise<T>): Promise<T> {
  const running = refreshing.get(key) as Promise<T> | undefined;
  if (running) return running;
  const started = refresh().finally(() => refreshing.delete(key));
  refreshing.set(key, started);
  return started;
}

/** Fetches a fresh quote with a price and caches it; null if none. Never throws. */
function refreshQuote(ticker: string): Promise<StockQuote | null> {
  return once(`quote:${ticker}`, async () => {
    // Yahoo answers unknown tickers with a quote without price: nothing to cache
    const quote = await yahooProvider.getQuote(ticker);
    if (quote?.price == null) return null;
    await cacheSafely(ticker, () => writePriceCache(ticker, quote));
    return quote;
  });
}

/** Fetches fresh fundamentals and caches them; null if none. Never throws. */
function refreshFundamentals(ticker: string): Promise<StockFundamentals | null> {
  return once(`fundamentals:${ticker}`, async () => {
    const fundamentals = await yahooProvider.getFundamentals(ticker);
    if (fundamentals !== null) {
      await cacheSafely(ticker, () => writeFundamentalsCache(ticker, fundamentals));
    }
    return fundamentals;
  });
}

/** A failed cache write must not fail the request: the fresh value is still returned. */
async function cacheSafely(ticker: string, write: () => Promise<void>): Promise<void> {
  try {
    await write();
  } catch (err) {
    console.error(`[stock] could not cache ${ticker}:`, err);
  }
}

/** The cached quote, or a fresh one when the cache is stale. Waits for the providers. */
export async function getCachedQuote(ticker: string): Promise<StockQuote | null> {
  const { quote, stale } = await readCachedQuote(ticker);
  // Without a fresh one, the last known quote beats none
  return stale ? ((await refreshQuote(ticker)) ?? quote) : quote;
}

/** The cached fundamentals, or fresh ones when the cache is stale. Waits for the providers. */
export async function getCachedFundamentals(ticker: string): Promise<StockFundamentals | null> {
  const { fundamentals, stale } = await readCachedFundamentals(ticker);
  return stale ? ((await refreshFundamentals(ticker)) ?? fundamentals) : fundamentals;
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

/** Pause between tickers in background refreshes: Yahoo answers bursts with 429. */
const BACKGROUND_DELAY_MS = 500;
const pause = () => new Promise((resolve) => setTimeout(resolve, BACKGROUND_DELAY_MS));

/**
 * For pages that show fundamentals: the given (missing or stale) ones are fetched one
 * ticker after another once the response is sent, so the next visit shows them.
 */
export function refreshFundamentalsLater(tickers: string[]): void {
  if (tickers.length === 0) return;
  after(async () => {
    for (const ticker of tickers) {
      await refreshFundamentals(ticker);
      await pause();
    }
  });
}

/** After an import: quotes and fundamentals of all tickers, one after another. */
export function refreshTickersLater(tickers: string[]): void {
  if (tickers.length === 0) return;
  after(async () => {
    for (const ticker of tickers) {
      await Promise.all([refreshQuote(ticker), refreshFundamentals(ticker)]);
      await pause();
    }
  });
}
/** Tickers refreshed in parallel when the user asks; small, so Yahoo does not throttle. */
const MANUAL_CONCURRENCY = 4;

/** Fresh quotes and fundamentals now, regardless of their age (the "Refresh" button). */
export async function refreshTickersNow(tickers: string[]): Promise<void> {
  for (let i = 0; i < tickers.length; i += MANUAL_CONCURRENCY) {
    await Promise.all(
      tickers
        .slice(i, i + MANUAL_CONCURRENCY)
        .map((t) => Promise.all([refreshQuote(t), refreshFundamentals(t)])),
    );
  }
}
