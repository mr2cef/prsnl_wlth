import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma before importing the module under test
vi.mock("@/lib/prisma", () => ({
  prisma: {
    priceCache: {
      findFirst: vi.fn(),
      upsert: vi.fn(),
    },
    fundamentalsCache: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    stock: {
      upsert: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  isPriceStale,
  isFundamentalsStale,
  writePriceCache,
  writeFundamentalsCache,
  readLatestPrice,
  readFundamentals,
} from "@/lib/stock/cache";
import type { StockQuote, StockFundamentals } from "@/lib/stock/provider";

const mockPrisma = prisma as unknown as {
  priceCache: { findFirst: ReturnType<typeof vi.fn>; upsert: ReturnType<typeof vi.fn> };
  fundamentalsCache: { findUnique: ReturnType<typeof vi.fn>; upsert: ReturnType<typeof vi.fn> };
  stock: { upsert: ReturnType<typeof vi.fn> };
};

const NOW = new Date("2025-06-01T12:00:00Z").getTime();

beforeEach(() => {
  vi.clearAllMocks();
  vi.setSystemTime(NOW);
});

// ────────────────────────────────────────────────────────────────────────────
// isPriceStale
// ────────────────────────────────────────────────────────────────────────────

describe("isPriceStale", () => {
  it("returns true when no cache entry exists", async () => {
    mockPrisma.priceCache.findFirst.mockResolvedValue(null);
    const result = await isPriceStale("AAPL");
    expect(result).toBe(true);
  });

  it("returns false when entry is 12 hours old (within 24h TTL)", async () => {
    const twelveHoursAgo = new Date(NOW - 12 * 60 * 60 * 1000);
    mockPrisma.priceCache.findFirst.mockResolvedValue({
      ticker: "AAPL",
      date: twelveHoursAgo,
      close: "150.00",
      currency: "USD",
    });
    const result = await isPriceStale("AAPL");
    expect(result).toBe(false);
  });

  it("returns true when entry is 25 hours old (past 24h TTL)", async () => {
    const twentyFiveHoursAgo = new Date(NOW - 25 * 60 * 60 * 1000);
    mockPrisma.priceCache.findFirst.mockResolvedValue({
      ticker: "AAPL",
      date: twentyFiveHoursAgo,
      close: "150.00",
      currency: "USD",
    });
    const result = await isPriceStale("AAPL");
    expect(result).toBe(true);
  });

  it("uses date field (not fetchedAt) for TTL — the PriceCache asymmetry", async () => {
    // PriceCache uses `date`; FundamentalsCache uses `fetchedAt` — different fields
    const recentDate = new Date(NOW - 1 * 60 * 60 * 1000); // 1 hour ago
    mockPrisma.priceCache.findFirst.mockResolvedValue({
      ticker: "AAPL",
      date: recentDate,
      close: "150.00",
      currency: "USD",
    });
    const result = await isPriceStale("AAPL");
    expect(result).toBe(false);
    // Verify correct query: orders by date desc, returns first (most recent)
    expect(mockPrisma.priceCache.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ticker: "AAPL" },
        orderBy: { date: "desc" },
      }),
    );
  });
});

// ────────────────────────────────────────────────────────────────────────────
// isFundamentalsStale
// ────────────────────────────────────────────────────────────────────────────

describe("isFundamentalsStale", () => {
  it("returns true when no cache entry exists", async () => {
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue(null);
    const result = await isFundamentalsStale("SAP.DE");
    expect(result).toBe(true);
  });

  it("returns false when fetchedAt is 3 days old (within 7-day TTL)", async () => {
    const threeDaysAgo = new Date(NOW - 3 * 24 * 60 * 60 * 1000);
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue({
      ticker: "SAP.DE",
      fetchedAt: threeDaysAgo,
      peRatio: "25.5",
    });
    const result = await isFundamentalsStale("SAP.DE");
    expect(result).toBe(false);
  });

  it("returns true when fetchedAt is 8 days old (past 7-day TTL)", async () => {
    const eightDaysAgo = new Date(NOW - 8 * 24 * 60 * 60 * 1000);
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue({
      ticker: "SAP.DE",
      fetchedAt: eightDaysAgo,
      peRatio: "25.5",
    });
    const result = await isFundamentalsStale("SAP.DE");
    expect(result).toBe(true);
  });

  it("uses fetchedAt field (not date) for TTL — the FundamentalsCache asymmetry", async () => {
    // FundamentalsCache is a single "latest" record per ticker — no date series
    const recentFetch = new Date(NOW - 1 * 24 * 60 * 60 * 1000); // 1 day ago
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue({
      ticker: "SAP.DE",
      fetchedAt: recentFetch,
    });
    await isFundamentalsStale("SAP.DE");
    expect(mockPrisma.fundamentalsCache.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ticker: "SAP.DE" },
      }),
    );
  });
});

// ────────────────────────────────────────────────────────────────────────────
// writePriceCache
// ────────────────────────────────────────────────────────────────────────────

describe("writePriceCache", () => {
  const quote: StockQuote = {
    ticker: "AAPL",
    price: 150.25,
    currency: "USD",
    name: "Apple Inc.",
    exchange: "NASDAQ",
    marketState: "REGULAR",
  };

  it("upserts Stock row with name and currency from quote", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.priceCache.upsert.mockResolvedValue({});

    await writePriceCache("AAPL", quote);

    expect(mockPrisma.stock.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ticker: "AAPL" },
        create: expect.objectContaining({ ticker: "AAPL", name: "Apple Inc.", currency: "USD" }),
        update: expect.objectContaining({ name: "Apple Inc.", currency: "USD" }),
      }),
    );
  });

  it("does not overwrite existing name when quote.name is null", async () => {
    const quoteNoName: StockQuote = { ...quote, name: null };
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.priceCache.upsert.mockResolvedValue({});

    await writePriceCache("AAPL", quoteNoName);

    const call = mockPrisma.stock.upsert.mock.calls[0][0];
    expect(call.create).not.toHaveProperty("name");
    expect(call.update).not.toHaveProperty("name");
  });

  it("maps quote.price to close field", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.priceCache.upsert.mockResolvedValue({});

    await writePriceCache("AAPL", quote);

    expect(mockPrisma.priceCache.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ close: quote.price }),
      }),
    );
  });

  it("sets open/high/low/volume to null", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.priceCache.upsert.mockResolvedValue({});

    await writePriceCache("AAPL", quote);

    expect(mockPrisma.priceCache.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          open: null,
          high: null,
          low: null,
          volume: null,
        }),
      }),
    );
  });

  it("uses quote.currency when present", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.priceCache.upsert.mockResolvedValue({});

    await writePriceCache("AAPL", quote);

    expect(mockPrisma.priceCache.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ currency: "USD" }),
      }),
    );
  });

  it("uses the stock's currency when the quote has none", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ currency: "EUR" });
    mockPrisma.priceCache.upsert.mockResolvedValue({});

    await writePriceCache("SAP.DE", { ...quote, currency: null });

    expect(mockPrisma.priceCache.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: expect.objectContaining({ currency: "EUR" }) }),
    );
  });

  it("does not cache a price whose currency is unknown", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ currency: null });

    await writePriceCache("AAPL", { ...quote, currency: null });

    expect(mockPrisma.priceCache.upsert).not.toHaveBeenCalled();
  });
});

// ────────────────────────────────────────────────────────────────────────────
// writeFundamentalsCache
// ────────────────────────────────────────────────────────────────────────────

describe("writeFundamentalsCache", () => {
  const fundamentals: StockFundamentals = {
    ticker: "AAPL",
    peRatio: 28.5,
    pbRatio: 45.2,
    evEbitda: 22.1,
    debtEquity: 1.5,
    dividendYield: 0.006,
    eps: 6.05,
    revenue: BigInt(400_000_000_000),
    freeCashFlow: BigInt(100_000_000_000),
    marketCap: BigInt(3_000_000_000_000),
    sharesOutstanding: BigInt(15_000_000_000),
    totalDebt: BigInt(120_000_000_000),
    totalCash: BigInt(60_000_000_000),
    description: "Apple Inc. designs, manufactures, and markets smartphones.",
    sector: "Technology",
    industry: "Consumer Electronics",
  };

  it("upserts Stock row first to satisfy FK constraint", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.fundamentalsCache.upsert.mockResolvedValue({});

    await writeFundamentalsCache("AAPL", fundamentals);

    expect(mockPrisma.stock.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ticker: "AAPL" },
        create: expect.objectContaining({ ticker: "AAPL" }),
        update: expect.objectContaining({}),
      }),
    );
  });

  it("writes all fundamental fields including fetchedAt", async () => {
    mockPrisma.stock.upsert.mockResolvedValue({ ticker: "AAPL" });
    mockPrisma.fundamentalsCache.upsert.mockResolvedValue({});

    await writeFundamentalsCache("AAPL", fundamentals);

    const call = mockPrisma.fundamentalsCache.upsert.mock.calls[0][0];
    expect(call.create).toMatchObject({
      peRatio: fundamentals.peRatio,
      pbRatio: fundamentals.pbRatio,
      revenue: fundamentals.revenue,
      marketCap: fundamentals.marketCap,
    });
    expect(call.create.fetchedAt).toBeInstanceOf(Date);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// readLatestPrice
// ────────────────────────────────────────────────────────────────────────────

describe("readLatestPrice", () => {
  it("returns null when no price exists", async () => {
    mockPrisma.priceCache.findFirst.mockResolvedValue(null);
    const result = await readLatestPrice("AAPL");
    expect(result).toBeNull();
  });

  it("returns the most recent PriceCache row", async () => {
    const row = {
      ticker: "AAPL",
      date: new Date(NOW),
      close: 150.25,
      open: null,
      high: null,
      low: null,
      volume: null,
      currency: "USD",
    };
    mockPrisma.priceCache.findFirst.mockResolvedValue(row);
    const result = await readLatestPrice("AAPL");
    expect(result).toEqual(row);
  });
});

// ────────────────────────────────────────────────────────────────────────────
// readFundamentals
// ────────────────────────────────────────────────────────────────────────────

describe("readFundamentals", () => {
  it("returns null when no fundamentals exist", async () => {
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue(null);
    const result = await readFundamentals("SAP.DE");
    expect(result).toBeNull();
  });

  it("returns the FundamentalsCache row", async () => {
    const row = {
      ticker: "SAP.DE",
      peRatio: "25.5",
      fetchedAt: new Date(NOW),
    };
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue(row);
    const result = await readFundamentals("SAP.DE");
    expect(result).toEqual(row);
  });
});
