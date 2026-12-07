import { after } from "next/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/stock/cache", () => ({
  readCachedQuote: vi.fn(),
  readCachedFundamentals: vi.fn(),
  writePriceCache: vi.fn(),
  writeFundamentalsCache: vi.fn(),
}));
vi.mock("@/lib/stock/yahoo-provider", () => ({
  yahooProvider: { getQuote: vi.fn(), getFundamentals: vi.fn() },
}));

import {
  readCachedFundamentals,
  readCachedQuote,
  writeFundamentalsCache,
  writePriceCache,
} from "@/lib/stock/cache";
import type { StockFundamentals, StockQuote } from "@/lib/stock/provider";
import {
  getCachedFundamentals,
  getCachedQuote,
  refreshFundamentalsLater,
} from "@/lib/stock/service";
import { yahooProvider } from "@/lib/stock/yahoo-provider";

const yahoo = vi.mocked(yahooProvider);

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
  });

  it("caches nothing when Yahoo has no quote or one without a price", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: null, stale: true });
    yahoo.getQuote.mockResolvedValueOnce(null);
    expect(await getCachedQuote("AAPL")).toBeNull();
    yahoo.getQuote.mockResolvedValueOnce({ ...quote(0), price: null });
    expect(await getCachedQuote("AAPL")).toBeNull();
    expect(writePriceCache).not.toHaveBeenCalled();
  });

  it("keeps the last cached quote when Yahoo has nothing", async () => {
    vi.mocked(readCachedQuote).mockResolvedValue({ quote: quote(150), stale: true });
    yahoo.getQuote.mockResolvedValue(null);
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

  it("fetches and caches when stale", async () => {
    vi.mocked(readCachedFundamentals).mockResolvedValue({ fundamentals: null, stale: true });
    yahoo.getFundamentals.mockResolvedValue(fundamentals);
    expect(await getCachedFundamentals("AAPL")).toBe(fundamentals);
    expect(writeFundamentalsCache).toHaveBeenCalledWith("AAPL", fundamentals);
  });
});

describe("refreshFundamentalsLater", () => {
  it("fetches the given tickers one after another after the response", async () => {
    vi.useFakeTimers();
    yahoo.getFundamentals.mockResolvedValue(fundamentals);
    refreshFundamentalsLater(["A", "B"]);
    const task = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
    const done = task();
    await vi.runAllTimersAsync();
    await done;
    expect(yahoo.getFundamentals.mock.calls.map(([t]) => t)).toEqual(["A", "B"]);
    expect(writeFundamentalsCache).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("schedules nothing when all fundamentals are fresh", () => {
    refreshFundamentalsLater([]);
    expect(after).not.toHaveBeenCalled();
  });
});
