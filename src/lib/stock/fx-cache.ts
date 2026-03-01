/**
 * DB cache helpers for FxRateCache.
 *
 * TTL: 24 hours (same as PriceCache).
 * Uses `fetchedAt` field for staleness checks (single record per currency pair).
 * No FK to Stock — FX pairs are currency-level, not stock-level.
 */

import { prisma } from '@/lib/prisma';
import { Prisma } from '@/generated/prisma/client';

const FX_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours — same as PriceCache

// ─── Staleness check ─────────────────────────────────────────────────────────

/**
 * isFxRateStale — true if no FxRateCache entry for (from, to) OR fetchedAt > 24h.
 */
export async function isFxRateStale(
  fromCurrency: string,
  toCurrency: string
): Promise<boolean> {
  const row = await prisma.fxRateCache.findUnique({
    where: { fromCurrency_toCurrency: { fromCurrency, toCurrency } },
    select: { fetchedAt: true },
  });
  if (!row) return true;
  return Date.now() - new Date(row.fetchedAt).getTime() > FX_TTL_MS;
}

// ─── Read helper ─────────────────────────────────────────────────────────────

/**
 * readFxRate — returns the cached rate as a number, or null if no entry.
 */
export async function readFxRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number | null> {
  const row = await prisma.fxRateCache.findUnique({
    where: { fromCurrency_toCurrency: { fromCurrency, toCurrency } },
    select: { rate: true },
  });
  return row?.rate?.toNumber() ?? null;
}

// ─── Write helper ────────────────────────────────────────────────────────────

/**
 * writeFxRate — upserts a rate with Decimal precision and current fetchedAt.
 */
export async function writeFxRate(
  fromCurrency: string,
  toCurrency: string,
  rate: number
): Promise<void> {
  await prisma.fxRateCache.upsert({
    where: { fromCurrency_toCurrency: { fromCurrency, toCurrency } },
    create: {
      fromCurrency,
      toCurrency,
      rate: new Prisma.Decimal(rate),
      fetchedAt: new Date(),
    },
    update: {
      rate: new Prisma.Decimal(rate),
      fetchedAt: new Date(),
    },
  });
}

// ─── Timestamp helper ────────────────────────────────────────────────────────

/**
 * getOldestFxTimestamp — returns the oldest fetchedAt among the given currency pairs,
 * or null if none cached. Used for "FX rates as of HH:MM" display.
 */
export async function getOldestFxTimestamp(
  pairs: Array<{ from: string; to: string }>
): Promise<Date | null> {
  if (pairs.length === 0) return null;
  const rows = await prisma.fxRateCache.findMany({
    where: {
      OR: pairs.map(p => ({
        fromCurrency: p.from,
        toCurrency: p.to,
      })),
    },
    select: { fetchedAt: true },
    orderBy: { fetchedAt: 'asc' },
    take: 1,
  });
  return rows.length > 0 ? rows[0].fetchedAt : null;
}
