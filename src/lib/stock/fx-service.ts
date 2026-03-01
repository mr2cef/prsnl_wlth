/**
 * SWR FX rate service — stale-while-revalidate for currency exchange rates.
 *
 * Pattern mirrors getCachedQuoteSWR from service.ts:
 * - Returns cached value immediately (even if stale)
 * - Schedules background refresh via after() if stale
 * - Returns null only for never-cached pairs
 * - Same-currency pairs return 1 without DB hit
 */

import { after } from 'next/server';
import YahooFinance from 'yahoo-finance2';
import { isFxRateStale, readFxRate, writeFxRate } from './fx-cache';

// Instantiate once — the v3 API is instance-based (same pattern as yahoo-provider.ts)
const yf = new YahooFinance();

/**
 * fetchFxRate — fetches live FX rate from Yahoo Finance.
 * Uses the "EURUSD=X" ticker format for currency pairs.
 */
async function fetchFxRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number | null> {
  try {
    const ticker = `${fromCurrency}${toCurrency}=X`;
    const result = await yf.quote(ticker);
    return result?.regularMarketPrice ?? null;
  } catch {
    return null;
  }
}

/**
 * getCachedFxRate — SWR variant for FX rates.
 * Returns 1 for same-currency pairs (no DB hit).
 * Returns cached rate immediately (even if stale).
 * Schedules background refresh via after() if stale.
 * Returns null only for never-cached pairs.
 */
export async function getCachedFxRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number | null> {
  if (fromCurrency === toCurrency) return 1;

  const stale = await isFxRateStale(fromCurrency, toCurrency);
  const cached = await readFxRate(fromCurrency, toCurrency);

  if (stale) {
    after(async () => {
      const rate = await fetchFxRate(fromCurrency, toCurrency);
      if (rate !== null) {
        await writeFxRate(fromCurrency, toCurrency, rate);
      }
    });
  }

  return cached;
}
