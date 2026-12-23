import { beforeEach, describe, expect, it, vi } from "vitest";

import { yahoo } from "../yahoo-client";
import { yahooProvider } from "../yahoo-provider";

vi.mock("../yahoo-client", () => ({
  yahoo: { quote: vi.fn(), quoteSummary: vi.fn(), fundamentalsTimeSeries: vi.fn() },
}));
const quote = yahoo.quote as unknown as ReturnType<typeof vi.fn>;
const quoteSummary = yahoo.quoteSummary as unknown as ReturnType<typeof vi.fn>;
const balanceSheets = yahoo.fundamentalsTimeSeries as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getQuote", () => {
  it("turns pence into pounds", async () => {
    quote.mockResolvedValue({ regularMarketPrice: 125.85, currency: "GBp", shortName: "VODAFONE" });
    expect(await yahooProvider.getQuote("VOD.L")).toEqual({
      ticker: "VOD.L",
      price: 1.2585,
      currency: "GBP",
      name: "VODAFONE",
      exchange: null,
      marketState: null,
    });
  });

  it("is null when Yahoo fails", async () => {
    quote.mockRejectedValue(new Error("down"));
    expect(await yahooProvider.getQuote("SAP.DE")).toBeNull();
  });
});

describe("getFundamentals", () => {
  it("rounds large amounts to bigint and leaves missing values null, not 0", async () => {
    quoteSummary.mockResolvedValue({
      summaryDetail: { trailingPE: 27.13, marketCap: 220_000_000_000.4 },
      financialData: { freeCashflow: -5 },
    });
    expect(await yahooProvider.getFundamentals("SAP.DE")).toMatchObject({
      peRatio: 27.13,
      marketCap: BigInt(220_000_000_000),
      freeCashFlow: BigInt(-5),
      pbRatio: null,
      sharesOutstanding: null,
      sector: null,
    });
  });

  it("counts the shares of all classes, or the listed one if Yahoo only knows that", async () => {
    // Alphabet: class A is less than half of the company
    const defaultKeyStatistics = { sharesOutstanding: 5_888, impliedSharesOutstanding: 12_294 };
    quoteSummary.mockResolvedValue({ defaultKeyStatistics });
    const alphabet = await yahooProvider.getFundamentals("GOOGL");
    expect(alphabet?.sharesOutstanding).toBe(BigInt(12_294));

    quoteSummary.mockResolvedValue({ defaultKeyStatistics: { sharesOutstanding: 5_888 } });
    const listedOnly = await yahooProvider.getFundamentals("GOOGL");
    expect(listedOnly?.sharesOutstanding).toBe(BigInt(5_888));
  });

  it("is null for an unknown ticker", async () => {
    quoteSummary.mockRejectedValue(new Error("Quote not found"));
    expect(await yahooProvider.getFundamentals("NOPE")).toBeNull();
  });

  // Shell in London: quoted in pence, reports in dollars
  const shell = {
    summaryDetail: { currency: "GBp", marketCap: 200, trailingPE: 8.9 },
    defaultKeyStatistics: { priceToBook: 147.4, enterpriseToEbitda: 3.83 },
    financialData: {
      financialCurrency: "USD",
      freeCashflow: 20,
      totalRevenue: 400,
      totalDebt: 100,
      totalCash: 50,
      ebitda: 60,
    },
  };

  it("converts amounts to the listing currency and computes P/B and EV/EBITDA", async () => {
    quoteSummary.mockResolvedValue(shell);
    quote.mockResolvedValue({ regularMarketPrice: 0.8, currency: "GBP" });
    balanceSheets.mockResolvedValue([
      { stockholdersEquity: 100 },
      { stockholdersEquity: 200 },
      { totalAssets: 1 },
    ]);
    const f = await yahooProvider.getFundamentals("SHEL.L");
    expect(quote).toHaveBeenCalledWith("USDGBP=X");
    expect(f).toMatchObject({
      peRatio: 8.9,
      marketCap: BigInt(200),
      freeCashFlow: BigInt(16),
      revenue: BigInt(320),
    });
    expect(f?.pbRatio).toBeCloseTo(200 / (200 * 0.8));
    expect(f?.evEbitda).toBeCloseTo((200 + 80 - 40) / (60 * 0.8));
  });

  it("has no P/B without a balance sheet, rather than a wrong one", async () => {
    quoteSummary.mockResolvedValue(shell);
    quote.mockResolvedValue({ regularMarketPrice: 0.8, currency: "GBP" });
    balanceSheets.mockRejectedValue(new Error("down"));
    expect((await yahooProvider.getFundamentals("SHEL.L"))?.pbRatio).toBeNull();
  });

  it("is null without an FX rate, so cached values stay", async () => {
    quoteSummary.mockResolvedValue(shell);
    quote.mockRejectedValue(new Error("down"));
    balanceSheets.mockResolvedValue([{ stockholdersEquity: 200 }]);
    expect(await yahooProvider.getFundamentals("SHEL.L")).toBeNull();
  });

  it("only fixes the unit when a London company reports in pounds", async () => {
    const financialData = { ...shell.financialData, financialCurrency: "GBP" };
    quoteSummary.mockResolvedValue({ ...shell, financialData });
    balanceSheets.mockResolvedValue([{ stockholdersEquity: 100 }]);
    const f = await yahooProvider.getFundamentals("TSCO.L");
    expect(f).toMatchObject({ pbRatio: 2, freeCashFlow: BigInt(20) });
    expect(quote).not.toHaveBeenCalled();
  });
});
