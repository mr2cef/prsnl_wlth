/**
 * Stock data from the cache, refreshed from Yahoo when stale. Never throws to the
 * caller; when Yahoo has nothing, the last cached value is returned.
 */

import { after } from "next/server";

import {
  readCachedFundamentals,
  readCachedQuote,
  readCachedQuotes,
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
 * Stale-while-revalidate: the cached quotes at once, even if stale, with a refresh after
 * the response. Never waits for a provider, so page renders do not block.
 * Null only for a ticker that was never cached.
 */
export async function getCachedQuotesSWR(
  tickers: string[],
): Promise<Map<string, StockQuote | null>> {
  const cached = await readCachedQuotes(tickers);
  for (const [ticker, { stale }] of cached) if (stale) after(() => refreshQuote(ticker));
  return new Map([...cached].map(([ticker, { quote }]) => [ticker, quote]));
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
/** A ticker is tried in the background at most this often, also when Yahoo has nothing. */
const BACKGROUND_RETRY_MS = 6 * 60 * 60 * 1000;

// One queue and one worker per process: renders and imports only add tickers, so
// parallel requests never run parallel loops against Yahoo
const queued = new Set<string>();
const lastTried = new Map<string, number>();
let draining = false;

/**
 * Queues tickers to refresh their stale quote and fundamentals after the response, one
 * after another. A ticker tried in the last 6 hours is skipped, so one that Yahoo does
 * not know is not asked again on every page view.
 */
export function refreshLater(tickers: string[], now = Date.now()): void {
  const due = tickers.filter(
    (t) => !queued.has(t) && now - (lastTried.get(t) ?? -Infinity) >= BACKGROUND_RETRY_MS,
  );
  if (due.length === 0) return;
  for (const t of due) queued.add(t);
  if (!draining) {
    draining = true;
    after(drainQueue);
  }
}

async function drainQueue(): Promise<void> {
  try {
    // A Set visits entries added while iterating, so later requests join this loop
    for (const ticker of queued) {
      queued.delete(ticker);
      lastTried.set(ticker, Date.now());
      // Both only call Yahoo when the cache is stale; neither throws
      await Promise.all([getCachedQuote(ticker), getCachedFundamentals(ticker)]).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, BACKGROUND_DELAY_MS));
    }
  } finally {
    draining = false;
  }
}

/** Tickers refreshed in parallel when the user asks; small, so Yahoo does not throttle. */
const MANUAL_CONCURRENCY = 4;

/** Fresh quotes and fundamentals now, regardless of their age. Returns the quotes. */
export async function refreshTickersNow(tickers: string[]): Promise<(StockQuote | null)[]> {
  const quotes: (StockQuote | null)[] = [];
  for (let i = 0; i < tickers.length; i += MANUAL_CONCURRENCY) {
    const batch = tickers.slice(i, i + MANUAL_CONCURRENCY);
    const results = await Promise.all(
      batch.map((t) => Promise.all([refreshQuote(t), refreshFundamentals(t)])),
    );
    quotes.push(...results.map(([quote]) => quote));
  }
  return quotes;
}
