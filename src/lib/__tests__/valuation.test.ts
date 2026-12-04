import { describe, expect, it } from "vitest";

import { computeCashFlows } from "../holdings";
import { toHoldingDto, valueDepot, type QuoteInput } from "../valuation";
import { cash, trade } from "./fixtures";

const quotes = (entries: Record<string, QuoteInput | null>) => new Map(Object.entries(entries));
const rates = (entries: Record<string, number | null> = {}) => new Map(Object.entries(entries));

describe("computeCashFlows", () => {
  it("counts deposits as invested when the depot has deposits", () => {
    const flows = computeCashFlows([
      cash("CASH_IN", 1000),
      trade("BUY", "AAPL", 2, 100, 1),
      cash("DIVIDEND", 5, "AAPL"),
      cash("CASH_OUT", 100),
    ]);
    expect(flows.cash.toString()).toBe("704");
    expect(flows.invested.toString()).toBe("900");
    expect(flows.dividends.toString()).toBe("5");
  });

  it("counts net purchase cost as invested when there are no deposits; cash holds dividends", () => {
    const flows = computeCashFlows([
      trade("BUY", "AAPL", 2, 100, 1),
      trade("SELL", "AAPL", 1, 120, 1),
    ]);
    expect(flows.invested.toString()).toBe("82"); // 201 - (120 - 1)
    expect(flows.cash.toString()).toBe("0");
  });
});

describe("valueDepot", () => {
  it("values a single-currency depot", () => {
    const v = valueDepot(
      [cash("CASH_IN", 1000), trade("BUY", "SAP", 10, 50), cash("DIVIDEND", 20, "SAP")],
      quotes({ SAP: { price: 60, currency: "EUR" } }),
      rates(),
      "EUR",
    );
    expect(v.stockValue.toString()).toBe("600");
    expect(v.cash?.toString()).toBe("520");
    expect(v.totalValue?.toString()).toBe("1120");
    expect(v.pnl?.toString()).toBe("120");
    expect(v.pnlPct?.toString()).toBe("12");
    const [sap] = v.holdings;
    expect(sap.pnl?.toString()).toBe("120"); // (60 - 50) * 10 + 20 dividends
    expect(sap.pnlPct?.toString()).toBe("24");
    expect(v.foreignCurrencies).toEqual([]);
  });

  it("converts foreign holdings with the current FX rate", () => {
    const v = valueDepot(
      [cash("CASH_IN", 2000), trade("BUY", "AAPL", 10, 100)],
      quotes({ AAPL: { price: 110, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    const [aapl] = v.holdings;
    expect(aapl.marketValue?.toString()).toBe("990");
    expect(aapl.convertedPnl?.toString()).toBe("90");
    expect(v.totalValue?.toString()).toBe("1990"); // 990 + 1000 cash
    expect(v.foreignCurrencies).toEqual(["USD"]);
    expect(v.missingFxRates).toBe(false);
  });

  it("leaves holdings without FX rate out of the totals instead of adding them unconverted", () => {
    const v = valueDepot(
      [trade("BUY", "AAPL", 10, 100), trade("BUY", "SAP", 1, 50)],
      quotes({ AAPL: { price: 110, currency: "USD" }, SAP: { price: 60, currency: "EUR" } }),
      rates({ USD: null }),
      "EUR",
    );
    expect(v.holdings.find((h) => h.ticker === "AAPL")?.marketValue).toBeNull();
    expect(v.stockValue.toString()).toBe("60");
    expect(v.missingFxRates).toBe(true);
    expect(v.missingPrices).toBe(false);
    // Its cost is invested but its value unknown, so a P&L would be a false loss
    expect(v.pnl).toBeNull();
    expect(v.pnlPct).toBeNull();
  });

  it("reports cash as unknown when a transaction cannot be converted", () => {
    // Neither dropping the USD purchase (cash 1000) nor adding it unconverted is right
    const v = valueDepot(
      [cash("CASH_IN", 1000), { ...trade("BUY", "AAPL", 10, 60), currency: "USD" }],
      quotes({ AAPL: { price: 70, currency: "USD" } }),
      rates({ USD: null }),
      "EUR",
    );
    expect(v.cash).toBeNull();
    expect(v.invested).toBeNull();
    expect(v.totalValue).toBeNull();
    expect(v.pnl).toBeNull();
    expect(v.missingFxRates).toBe(true);
  });

  it("flags holdings without a quote", () => {
    const v = valueDepot([trade("BUY", "XYZ", 1, 10)], quotes({ XYZ: null }), rates(), "EUR");
    expect(v.missingPrices).toBe(true);
    expect(v.holdings[0].pnl).toBeNull();
    expect(v.pnl).toBeNull();
    expect(toHoldingDto(v.holdings[0])).toMatchObject({ currency: "N/A", currentPrice: null });
  });

  it("values a depot without deposits including its dividends", () => {
    const v = valueDepot(
      [trade("BUY", "SAP", 10, 50), cash("DIVIDEND", 20, "SAP")],
      quotes({ SAP: { price: 55, currency: "EUR" } }),
      rates(),
      "EUR",
    );
    expect(v.cash?.toString()).toBe("20");
    expect(v.totalValue?.toString()).toBe("570");
    expect(v.pnl?.toString()).toBe("70");
  });

  it("shows no gain when purchases exceed deposits and prices are unchanged", () => {
    const v = valueDepot(
      [cash("CASH_IN", 1000), trade("BUY", "SAP", 10, 200)],
      quotes({ SAP: { price: 200, currency: "EUR" } }),
      rates(),
      "EUR",
    );
    expect(v.cash?.toString()).toBe("-1000");
    expect(v.pnl?.toString()).toBe("0");
  });

  it("converts foreign trades at the current rate until trade-day rates are stored", () => {
    const v = valueDepot(
      [{ ...trade("BUY", "AAPL", 10, 100), currency: "USD" }],
      quotes({ AAPL: { price: 100, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(v.invested?.toString()).toBe("900");
    expect(v.totalValue?.toString()).toBe("900");
    expect(v.pnl?.toString()).toBe("0");
  });

  it("returns no percentage for a depot without invested capital", () => {
    expect(valueDepot([], quotes({}), rates(), "EUR").pnlPct).toBeNull();
  });
});

describe("toHoldingDto", () => {
  it("serializes Decimals as fixed-point strings", () => {
    const v = valueDepot(
      [trade("BUY", "AAPL", 3, 100)],
      quotes({ AAPL: { price: 110, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(toHoldingDto(v.holdings[0])).toEqual({
      ticker: "AAPL",
      quantity: "3.000000",
      avgCost: "100.0000",
      totalCost: "300.00",
      currentPrice: "110.0000",
      unrealizedPnl: "30.00",
      unrealizedPnlPct: "10.00",
      currency: "USD",
      nativeMarketValue: "330.00",
      convertedMarketValue: "297.00",
      convertedPnl: "27.00",
      fxRate: 0.9,
    });
  });
});
