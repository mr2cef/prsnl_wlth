import { Decimal } from "@prisma/client/runtime/client";
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock all dependencies before importing the module under test
vi.mock("@/lib/stock/cache", () => ({
  isPriceStale: vi.fn(),
  isFundamentalsStale: vi.fn(),
  readLatestPrice: vi.fn(),
  readFundamentals: vi.fn(),
  writePriceCache: vi.fn(),
  writeFundamentalsCache: vi.fn(),
}));

vi.mock("@/lib/stock/yahoo-provider", () => ({
  yahooProvider: {
    getQuote: vi.fn(),
    getFundamentals: vi.fn(),
  },
}));

vi.mock("@/lib/stock/finnhub-provider", () => ({
  finnhubProvider: {
    getQuote: vi.fn(),
    getFundamentals: vi.fn(),
  },
}));

import {
  isPriceStale,
  isFundamentalsStale,
  readLatestPrice,
  readFundamentals,
  writePriceCache,
  writeFundamentalsCache,
} from "@/lib/stock/cache";
import { finnhubProvider } from "@/lib/stock/finnhub-provider";
import type { StockQuote, StockFundamentals } from "@/lib/stock/provider";
import { getCachedQuote, getCachedFundamentals } from "@/lib/stock/service";
import { yahooProvider } from "@/lib/stock/yahoo-provider";

const mockCache = {
  isPriceStale: isPriceStale as ReturnType<typeof vi.fn>,
  isFundamentalsStale: isFundamentalsStale as ReturnType<typeof vi.fn>,
  readLatestPrice: readLatestPrice as ReturnType<typeof vi.fn>,
  readFundamentals: readFundamentals as ReturnType<typeof vi.fn>,
  writePriceCache: writePriceCache as ReturnType<typeof vi.fn>,
  writeFundamentalsCache: writeFundamentalsCache as ReturnType<typeof vi.fn>,
};
const mockYahoo = yahooProvider as {
  getQuote: ReturnType<typeof vi.fn>;
  getFundamentals: ReturnType<typeof vi.fn>;
};
const mockFinnhub = finnhubProvider as {
  getQuote: ReturnType<typeof vi.fn>;
  getFundamentals: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();
});

// ────────────────────────────────────────────────────────────────────────────
// getCachedQuote
// ────────────────────────────────────────────────────────────────────────────

describe("getCachedQuote", () => {
  const cachedPriceRow = {
    ticker: "AAPL",
    date: new Date("2025-06-01"),
    close: new Decimal("150.25"),
    open: null,
    high: null,
    low: null,
    volume: null,
    currency: "USD",
  };

  const freshQuote: StockQuote = {
    ticker: "AAPL",
    price: 151.0,
    currency: "USD",
    name: "Apple Inc.",
    exchange: "NASDAQ",
    marketState: "REGULAR",
  };

  it("returns cached data when cache is fresh — zero provider calls", async () => {
    mockCache.isPriceStale.mockResolvedValue(false);
    mockCache.readLatestPrice.mockResolvedValue(cachedPriceRow);

    const result = await getCachedQuote("AAPL");

    // PriceCache row is mapped: close → price (number), extra DB fields stripped
    expect(result).toEqual({
      ticker: "AAPL",
      price: 150.25,
      currency: "USD",
      name: null,
      exchange: null,
      marketState: null,
    });
    expect(mockYahoo.getQuote).not.toHaveBeenCalled();
    expect(mockFinnhub.getQuote).not.toHaveBeenCalled();
    expect(mockCache.writePriceCache).not.toHaveBeenCalled();
  });

  it("calls yahoo when cache is stale, writes result, returns quote", async () => {
    mockCache.isPriceStale.mockResolvedValue(true);
    mockYahoo.getQuote.mockResolvedValue(freshQuote);
    mockCache.writePriceCache.mockResolvedValue(undefined);

    const result = await getCachedQuote("AAPL");

    expect(mockYahoo.getQuote).toHaveBeenCalledWith("AAPL");
    expect(mockCache.writePriceCache).toHaveBeenCalledWith("AAPL", freshQuote);
    expect(result).toEqual(freshQuote);
  });

  it("falls back to finnhub when yahoo throws, writes result, returns quote", async () => {
    const finnhubQuote: StockQuote = {
      ticker: "AIR.PA",
      price: 155.2,
      currency: null,
      name: null,
      exchange: null,
      marketState: null,
    };
    mockCache.isPriceStale.mockResolvedValue(true);
    mockYahoo.getQuote.mockRejectedValue(new Error("network error"));
    mockFinnhub.getQuote.mockResolvedValue(finnhubQuote);
    mockCache.writePriceCache.mockResolvedValue(undefined);

    const result = await getCachedQuote("AIR.PA");

    expect(mockYahoo.getQuote).toHaveBeenCalledWith("AIR.PA");
    expect(mockFinnhub.getQuote).toHaveBeenCalledWith("AIR.PA");
    expect(mockCache.writePriceCache).toHaveBeenCalledWith("AIR.PA", finnhubQuote);
    expect(result).toEqual(finnhubQuote);
  });

  it("returns null when both providers return null — does not throw", async () => {
    mockCache.isPriceStale.mockResolvedValue(true);
    mockYahoo.getQuote.mockResolvedValue(null);
    mockFinnhub.getQuote.mockResolvedValue(null);

    const result = await getCachedQuote("DELISTED");

    expect(result).toBeNull();
    expect(mockCache.writePriceCache).not.toHaveBeenCalled();
  });

  it("returns null when yahoo throws and finnhub also throws — does not throw", async () => {
    mockCache.isPriceStale.mockResolvedValue(true);
    mockYahoo.getQuote.mockRejectedValue(new Error("yahoo down"));
    mockFinnhub.getQuote.mockRejectedValue(new Error("finnhub down"));

    const result = await getCachedQuote("AAPL");

    expect(result).toBeNull();
    expect(mockCache.writePriceCache).not.toHaveBeenCalled();
  });

  it("confirms zero yahoo calls on second lookup within TTL (STOCK-03 criterion)", async () => {
    // First call — cache is stale
    mockCache.isPriceStale.mockResolvedValueOnce(true);
    mockYahoo.getQuote.mockResolvedValueOnce(freshQuote);
    mockCache.writePriceCache.mockResolvedValue(undefined);
    await getCachedQuote("AAPL");
    expect(mockYahoo.getQuote).toHaveBeenCalledTimes(1);

    // Second call — cache is now fresh
    vi.clearAllMocks();
    mockCache.isPriceStale.mockResolvedValue(false);
    mockCache.readLatestPrice.mockResolvedValue(cachedPriceRow);
    await getCachedQuote("AAPL");
    expect(mockYahoo.getQuote).toHaveBeenCalledTimes(0); // zero calls
  });
});

// ────────────────────────────────────────────────────────────────────────────
// getCachedFundamentals
// ────────────────────────────────────────────────────────────────────────────

describe("getCachedFundamentals", () => {
  const cachedFundamentalsRow = {
    ticker: "AAPL",
    peRatio: new Decimal("28.5"),
    pbRatio: null,
    evEbitda: null,
    debtEquity: null,
    dividendYield: null,
    eps: null,
    revenue: null,
    freeCashFlow: null,
    marketCap: null,
    sharesOutstanding: null,
    totalDebt: null,
    totalCash: null,
    fetchedAt: new Date("2025-05-25"),
  };

  const freshFundamentals: StockFundamentals = {
    ticker: "AAPL",
    peRatio: 28.5,
    pbRatio: 45.2,
    evEbitda: null,
    debtEquity: null,
    dividendYield: null,
    eps: null,
    revenue: null,
    freeCashFlow: null,
    marketCap: null,
    sharesOutstanding: null,
    totalDebt: null,
    totalCash: null,
    description: null,
    sector: null,
    industry: null,
  };

  it("returns cached data as numbers when cache is fresh — zero provider calls", async () => {
    mockCache.isFundamentalsStale.mockResolvedValue(false);
    mockCache.readFundamentals.mockResolvedValue({ ...cachedFundamentalsRow, description: null });

    const result = await getCachedFundamentals("AAPL");

    // Decimal from the cache must arrive as a number (JSON would make it a string)
    expect(result).toEqual({ ...freshFundamentals, pbRatio: null });
    expect(mockYahoo.getFundamentals).not.toHaveBeenCalled();
    expect(mockFinnhub.getFundamentals).not.toHaveBeenCalled();
    expect(mockCache.writeFundamentalsCache).not.toHaveBeenCalled();
  });

  it("fetches from yahoo when stale, writes result, returns fundamentals", async () => {
    mockCache.isFundamentalsStale.mockResolvedValue(true);
    mockYahoo.getFundamentals.mockResolvedValue(freshFundamentals);
    mockCache.writeFundamentalsCache.mockResolvedValue(undefined);

    const result = await getCachedFundamentals("AAPL");

    expect(mockYahoo.getFundamentals).toHaveBeenCalledWith("AAPL");
    expect(mockCache.writeFundamentalsCache).toHaveBeenCalledWith("AAPL", freshFundamentals);
    expect(result).toEqual(freshFundamentals);
  });

  it("falls back to finnhub when yahoo throws", async () => {
    const finnhubFundamentals: StockFundamentals = { ...freshFundamentals, peRatio: 20.1 };
    mockCache.isFundamentalsStale.mockResolvedValue(true);
    mockYahoo.getFundamentals.mockRejectedValue(new Error("yahoo error"));
    mockFinnhub.getFundamentals.mockResolvedValue(finnhubFundamentals);
    mockCache.writeFundamentalsCache.mockResolvedValue(undefined);

    const result = await getCachedFundamentals("SAP.DE");

    expect(mockFinnhub.getFundamentals).toHaveBeenCalledWith("SAP.DE");
    expect(mockCache.writeFundamentalsCache).toHaveBeenCalledWith("SAP.DE", finnhubFundamentals);
    expect(result).toEqual(finnhubFundamentals);
  });

  it("returns null when both providers fail — does not throw", async () => {
    mockCache.isFundamentalsStale.mockResolvedValue(true);
    mockYahoo.getFundamentals.mockResolvedValue(null);
    mockFinnhub.getFundamentals.mockResolvedValue(null);

    const result = await getCachedFundamentals("DELISTED");

    expect(result).toBeNull();
    expect(mockCache.writeFundamentalsCache).not.toHaveBeenCalled();
  });
});
