/**
 * Current FX rates (FxRateCache), stale-while-revalidate like getCachedQuotesSWR:
 * the cached rate at once, a refresh from Yahoo after the response when it is a day old.
 * Trade-day rates are in fx-history.ts.
 */

import { after } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { DAY_MS, isStale } from "./cache";
import { yahoo } from "./yahoo-client";

const FX_TTL_MS = DAY_MS;
const refreshing = new Map<string, Promise<void>>();

const pair = (fromCurrency: string, toCurrency: string) => ({
  fromCurrency_toCurrency: { fromCurrency, toCurrency },
});

/**
 * Fetches the live rate from Yahoo ("EURUSD=X") and caches it. A refresh of the same pair
 * that is already running is shared, so a caller waits for its result.
 */
export function refreshFxRate(fromCurrency: string, toCurrency: string): Promise<void> {
  const key = `${fromCurrency}${toCurrency}`;
  const running = refreshing.get(key);
  if (running) return running;
  const started = fetchFxRate(fromCurrency, toCurrency, key).finally(() => refreshing.delete(key));
  refreshing.set(key, started);
  return started;
}

async function fetchFxRate(fromCurrency: string, toCurrency: string, key: string) {
  try {
    const quote = await yahoo.quote(`${key}=X`).catch(() => null);
    const rate = quote?.regularMarketPrice;
    if (rate == null) return;
    const data = { rate: new Prisma.Decimal(rate), fetchedAt: new Date() };
    await prisma.fxRateCache.upsert({
      where: pair(fromCurrency, toCurrency),
      create: { fromCurrency, toCurrency, ...data },
      update: data,
    });
  } catch (err) {
    console.error(`[fx] could not refresh ${key}:`, err);
  }
}

/** The cached rate (1 for the same currency), null if never cached. Never waits for Yahoo. */
export async function getCachedFxRate(
  fromCurrency: string,
  toCurrency: string,
): Promise<number | null> {
  if (fromCurrency === toCurrency) return 1;
  const row = await prisma.fxRateCache.findUnique({ where: pair(fromCurrency, toCurrency) });
  if (isStale(row?.fetchedAt, FX_TTL_MS)) after(() => refreshFxRate(fromCurrency, toCurrency));
  return row?.rate.toNumber() ?? null;
}

/** The oldest fetchedAt among the pairs, for "FX rates as of HH:MM"; null if none cached. */
export async function getOldestFxTimestamp(
  pairs: Array<{ from: string; to: string }>,
): Promise<Date | null> {
  if (pairs.length === 0) return null;
  const oldest = await prisma.fxRateCache.findFirst({
    where: { OR: pairs.map((p) => ({ fromCurrency: p.from, toCurrency: p.to })) },
    select: { fetchedAt: true },
    orderBy: { fetchedAt: "asc" },
  });
  return oldest?.fetchedAt ?? null;
}
