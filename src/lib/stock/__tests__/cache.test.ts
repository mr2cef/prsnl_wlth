import { Decimal } from "@prisma/client/runtime/client";
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma before importing the module under test
vi.mock("@/lib/prisma", () => ({
  prisma: {
    priceCache: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      groupBy: vi.fn(),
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
  isStale,
  readCachedFundamentals,
  readCachedQuote,
  readCachedQuotes,
  writeFundamentalsCache,
  writePriceCache,
} from "@/lib/stock/cache";
import type { StockQuote, StockFundamentals } from "@/lib/stock/provider";

const mockPrisma = prisma as unknown as {
  priceCache: {
    findFirst: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    groupBy: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
  };
  fundamentalsCache: { findUnique: ReturnType<typeof vi.fn>; upsert: ReturnType<typeof vi.fn> };
  stock: { upsert: ReturnType<typeof vi.fn> };
};

const NOW = new Date("2025-06-01T12:00:00Z").getTime();

beforeEach(() => {
  vi.clearAllMocks();
  vi.setSystemTime(NOW);
});

describe("isStale", () => {
  const DAY = 24 * 60 * 60 * 1000;

  it("is stale without an entry", () => {
    expect(isStale(null, DAY)).toBe(true);
  });

  it("is fresh within the TTL and stale after it", () => {
    expect(isStale(new Date(NOW - 12 * 60 * 60 * 1000), DAY)).toBe(false);
    expect(isStale(new Date(NOW - 25 * 60 * 60 * 1000), DAY)).toBe(true);
  });
});

describe("readCachedQuote", () => {
  it("maps the latest row and judges staleness by its date", async () => {
    mockPrisma.priceCache.findFirst.mockResolvedValue({
      ticker: "AAPL",
      date: new Date(NOW - 25 * 60 * 60 * 1000),
      close: new Decimal("150.25"),
      currency: "USD",
    });
    expect(await readCachedQuote("AAPL")).toEqual({
      quote: {
        ticker: "AAPL",
        price: 150.25,
        currency: "USD",
        name: null,
        exchange: null,
        marketState: null,
      },
      stale: true,
    });
  });

  it("is null and stale for a ticker never cached", async () => {
    mockPrisma.priceCache.findFirst.mockResolvedValue(null);
    expect(await readCachedQuote("NEW")).toEqual({ quote: null, stale: true });
  });
});

describe("readCachedQuotes", () => {
  const row = (ticker: string, hoursAgo: number, close: string) => ({
    ticker,
    date: new Date(NOW - hoursAgo * 60 * 60 * 1000),
    close: new Decimal(close),
    currency: "USD",
  });

  it("takes the newest recent row per ticker from one query", async () => {
    mockPrisma.priceCache.findMany.mockResolvedValueOnce([
      row("AAPL", 26, "150"),
      row("MSFT", 3, "400"),
      row("AAPL", 2, "151"),
    ]);
    const quotes = await readCachedQuotes(["AAPL", "MSFT"]);
    expect(quotes.get("AAPL")).toMatchObject({ quote: { price: 151 }, stale: false });
    expect(quotes.get("MSFT")).toMatchObject({ quote: { price: 400 }, stale: false });
    expect(mockPrisma.priceCache.groupBy).not.toHaveBeenCalled();
  });

  it("looks up older and never cached tickers together, not one by one", async () => {
    mockPrisma.priceCache.findMany
      .mockResolvedValueOnce([row("AAPL", 2, "151")])
      .mockResolvedValueOnce([row("OLD", 24 * 30, "12")]);
    mockPrisma.priceCache.groupBy.mockResolvedValue([
      { ticker: "OLD", _max: { date: new Date(NOW - 24 * 30 * 60 * 60 * 1000) } },
    ]);
    const quotes = await readCachedQuotes(["AAPL", "OLD", "NEW"]);
    expect(quotes.get("AAPL")).toMatchObject({ quote: { price: 151 }, stale: false });
    expect(quotes.get("OLD")).toMatchObject({ quote: { price: 12 }, stale: true });
    expect(quotes.get("NEW")).toEqual({ quote: null, stale: true });
    expect(mockPrisma.priceCache.findMany).toHaveBeenCalledTimes(2);
    expect(mockPrisma.priceCache.findFirst).not.toHaveBeenCalled();
  });
});

describe("readCachedFundamentals", () => {
  it("returns ratios as numbers and is fresh within a week of fetchedAt", async () => {
    mockPrisma.fundamentalsCache.findUnique.mockResolvedValue({
      ticker: "AAPL",
      peRatio: new Decimal("28.5"),
      pbRatio: null,
      evEbitda: null,
      debtEquity: null,
      dividendYield: new Decimal("0.006"),
      eps: null,
      revenue: BigInt(400),
      freeCashFlow: null,
      marketCap: null,
      sharesOutstanding: null,
      totalDebt: null,
      totalCash: null,
      description: null,
      fetchedAt: new Date(NOW - 3 * 24 * 60 * 60 * 1000),
    });
    const { fundamentals, stale } = await readCachedFundamentals("AAPL");
    expect(stale).toBe(false);
    expect(fundamentals).toMatchObject({
      peRatio: 28.5,
      dividendYield: 0.006,
      revenue: BigInt(400),
    });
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
