import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock prisma before importing the module under test
vi.mock('@/lib/prisma', () => ({
  prisma: {
    fxRateCache: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

import { prisma } from '@/lib/prisma';
import {
  isFxRateStale,
  readFxRate,
  writeFxRate,
  getOldestFxTimestamp,
} from '@/lib/stock/fx-cache';

const mockPrisma = prisma as unknown as {
  fxRateCache: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
  };
};

const NOW = new Date('2025-06-01T12:00:00Z').getTime();

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

// ────────────────────────────────────────────────────────────────────────────
// isFxRateStale
// ────────────────────────────────────────────────────────────────────────────

describe('isFxRateStale', () => {
  it('returns true when no cache entry exists', async () => {
    mockPrisma.fxRateCache.findUnique.mockResolvedValue(null);
    expect(await isFxRateStale('USD', 'EUR')).toBe(true);
  });

  it('returns false when fetchedAt is 12 hours old (within 24h TTL)', async () => {
    const twelveHoursAgo = new Date(NOW - 12 * 60 * 60 * 1000);
    mockPrisma.fxRateCache.findUnique.mockResolvedValue({
      fetchedAt: twelveHoursAgo,
    });
    expect(await isFxRateStale('USD', 'EUR')).toBe(false);
  });

  it('returns true when fetchedAt is 25 hours old (past 24h TTL)', async () => {
    const twentyFiveHoursAgo = new Date(NOW - 25 * 60 * 60 * 1000);
    mockPrisma.fxRateCache.findUnique.mockResolvedValue({
      fetchedAt: twentyFiveHoursAgo,
    });
    expect(await isFxRateStale('USD', 'EUR')).toBe(true);
  });

  it('queries with composite PK (fromCurrency_toCurrency)', async () => {
    mockPrisma.fxRateCache.findUnique.mockResolvedValue(null);
    await isFxRateStale('GBP', 'EUR');
    expect(mockPrisma.fxRateCache.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          fromCurrency_toCurrency: {
            fromCurrency: 'GBP',
            toCurrency: 'EUR',
          },
        },
      })
    );
  });
});

// ────────────────────────────────────────────────────────────────────────────
// readFxRate
// ────────────────────────────────────────────────────────────────────────────

describe('readFxRate', () => {
  it('returns rate as number when row exists', async () => {
    mockPrisma.fxRateCache.findUnique.mockResolvedValue({
      rate: { toNumber: () => 0.92 },
    });
    expect(await readFxRate('USD', 'EUR')).toBe(0.92);
  });

  it('returns null when no row exists', async () => {
    mockPrisma.fxRateCache.findUnique.mockResolvedValue(null);
    expect(await readFxRate('USD', 'EUR')).toBeNull();
  });
});

// ────────────────────────────────────────────────────────────────────────────
// writeFxRate
// ────────────────────────────────────────────────────────────────────────────

describe('writeFxRate', () => {
  it('calls upsert with correct composite key and Decimal rate', async () => {
    mockPrisma.fxRateCache.upsert.mockResolvedValue({});
    await writeFxRate('USD', 'EUR', 0.92);

    expect(mockPrisma.fxRateCache.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          fromCurrency_toCurrency: {
            fromCurrency: 'USD',
            toCurrency: 'EUR',
          },
        },
        create: expect.objectContaining({
          fromCurrency: 'USD',
          toCurrency: 'EUR',
        }),
      })
    );

    // Verify fetchedAt is set
    const call = mockPrisma.fxRateCache.upsert.mock.calls[0][0];
    expect(call.create.fetchedAt).toBeInstanceOf(Date);
    expect(call.update.fetchedAt).toBeInstanceOf(Date);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// getOldestFxTimestamp
// ────────────────────────────────────────────────────────────────────────────

describe('getOldestFxTimestamp', () => {
  it('returns null for empty pairs array', async () => {
    expect(await getOldestFxTimestamp([])).toBeNull();
  });

  it('returns oldest fetchedAt from matching pairs', async () => {
    const oldest = new Date(NOW - 20 * 60 * 60 * 1000);
    mockPrisma.fxRateCache.findMany.mockResolvedValue([
      { fetchedAt: oldest },
    ]);
    const result = await getOldestFxTimestamp([
      { from: 'USD', to: 'EUR' },
      { from: 'GBP', to: 'EUR' },
    ]);
    expect(result).toEqual(oldest);
  });

  it('returns null when no pairs are cached', async () => {
    mockPrisma.fxRateCache.findMany.mockResolvedValue([]);
    const result = await getOldestFxTimestamp([
      { from: 'USD', to: 'EUR' },
    ]);
    expect(result).toBeNull();
  });
});
