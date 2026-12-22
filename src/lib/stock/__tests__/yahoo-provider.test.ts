import { beforeEach, describe, expect, it, vi } from "vitest";

import { yahoo } from "../yahoo-client";
import { yahooProvider } from "../yahoo-provider";

vi.mock("../yahoo-client", () => ({ yahoo: { quote: vi.fn(), quoteSummary: vi.fn() } }));
const quote = yahoo.quote as unknown as ReturnType<typeof vi.fn>;
const quoteSummary = yahoo.quoteSummary as unknown as ReturnType<typeof vi.fn>;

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

  it("is null for an unknown ticker", async () => {
    quoteSummary.mockRejectedValue(new Error("Quote not found"));
    expect(await yahooProvider.getFundamentals("NOPE")).toBeNull();
  });
});
