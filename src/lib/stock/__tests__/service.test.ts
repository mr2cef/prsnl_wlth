import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/stock/cache", () => ({
  readCachedQuote: vi.fn(),
  readCachedFundamentals: vi.fn(),
  writePriceCache: vi.fn(),
  writeFundamentalsCache: vi.fn(),
}));
vi.mock("@/lib/stock/yahoo-provider", () => ({
  yahooProvider: { getQuote: vi.fn(), getFundamentals: vi.fn() },
}));
vi.mock("@/lib/stock/finnhub-provider", () => ({
  finnhubProvider: { getQuote: vi.fn(), getFundamentals: vi.fn() },
}));

import {
  readCachedFundamentals,
  readCachedQuote,
  writeFundamentalsCache,
  writePriceCache,
} from "@/lib/stock/cache";
import { finnhubProvider } from "@/lib/stock/finnhub-provider";
import type { StockFundamentals, StockQuote } from "@/lib/stock/provider";
import { getCachedFundamentals, getCachedQuote } from "@/lib/stock/service";
import { yahooProvider } from "@/lib/stock/yahoo-provider";

const yahoo = vi.mocked(yahooProvider);
const finnhub = vi.mocked(finnhubProvider);

const quote = (price: number): StockQuote => ({
  ticker: "AAPL",
  price,
  currency: "USD",
  name: null,
  exchange: null,
  marketState: null,
});
const fundamentals = { ticker: "AAPL", peRatio: 28.5 } as StockFundamentals;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getCachedQuote", () => {
  it("serves a fresh cache without asking a provider", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: quote(150), stale: false });
    expect(await getCachedQuote("AAPL")).toEqual(quote(150));
    expect(yahoo.getQuote).not.toHaveBeenCalled();
  });

  it("fetches from Yahoo when stale and caches the result", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: quote(150), stale: true });
    yahoo.getQuote.mockResolvedValue(quote(151));
    expect(await getCachedQuote("AAPL")).toEqual(quote(151));
    expect(writePriceCache).toHaveBeenCalledWith("AAPL", quote(151));
    expect(finnhub.getQuote).not.toHaveBeenCalled();
  });

  it("falls back to Finnhub when Yahoo fails or has nothing", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: null, stale: true });
    yahoo.getQuote.mockRejectedValueOnce(new Error("429"));
    finnhub.getQuote.mockResolvedValueOnce(quote(152));
    expect(await getCachedQuote("AAPL")).toEqual(quote(152));

    yahoo.getQuote.mockResolvedValueOnce(null);
    finnhub.getQuote.mockResolvedValueOnce(quote(153));
    expect(await getCachedQuote("AAPL")).toEqual(quote(153));
  });

  it("returns null without throwing when no provider has a quote", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: null, stale: true });
    yahoo.getQuote.mockRejectedValue(new Error("down"));
    finnhub.getQuote.mockRejectedValue(new Error("down"));
    expect(await getCachedQuote("AAPL")).toBeNull();
    expect(writePriceCache).not.toHaveBeenCalled();
  });

  it("asks Finnhub when Yahoo answers without a price", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: null, stale: true });
    yahoo.getQuote.mockResolvedValue({ ...quote(0), price: null });
    finnhub.getQuote.mockResolvedValue(quote(154));
    expect(await getCachedQuote("AAPL")).toEqual(quote(154));
    expect(writePriceCache).toHaveBeenCalledWith("AAPL", quote(154));
  });

  it("keeps the last cached quote when no provider answers", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: quote(150), stale: true });
    yahoo.getQuote.mockResolvedValue(null);
    finnhub.getQuote.mockResolvedValue(null);
    expect(await getCachedQuote("AAPL")).toEqual(quote(150));
  });

  it("returns a fresh quote even when caching it fails", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: null, stale: true });
    yahoo.getQuote.mockResolvedValue(quote(155));
    vi.mocked(writePriceCache).mockRejectedValueOnce(new Error("SQLITE_BUSY"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getCachedQuote("AAPL")).toEqual(quote(155));
  });
});

describe("getCachedFundamentals", () => {
  it("serves a fresh cache without asking a provider", async () => {
    vi.mocked(readCachedFundamentals).mockResolvedValue({ fundamentals, stale: false });
    expect(await getCachedFundamentals("AAPL")).toBe(fundamentals);
    expect(yahoo.getFundamentals).not.toHaveBeenCalled();
  });

  it("fetches and caches when stale, with the same fallback", async () => {
    vi.mocked(readCachedFundamentals).mockResolvedValue({ fundamentals: null, stale: true });
    yahoo.getFundamentals.mockRejectedValue(new Error("down"));
    finnhub.getFundamentals.mockResolvedValue(fundamentals);
    expect(await getCachedFundamentals("AAPL")).toBe(fundamentals);
    expect(writeFundamentalsCache).toHaveBeenCalledWith("AAPL", fundamentals);
  });
});
