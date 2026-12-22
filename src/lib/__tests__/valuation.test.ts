import { describe, expect, it } from "vitest";

import { computeCashFlows } from "../holdings";
import { toHoldingDto, valueDepot, type QuoteInput } from "../valuation";
import { cash, inCurrency, trade } from "./fixtures";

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
    expect(v.cash.toString()).toBe("520");
    expect(v.totalValue.toString()).toBe("1120");
    expect(v.pnl?.toString()).toBe("120");
    expect(v.pnlPct?.toString()).toBe("12");
    const [sap] = v.holdings;
    expect(sap.pnl?.toString()).toBe("120"); // (60 - 50) * 10 + 20 dividends
    expect(sap.pnlPct?.toString()).toBe("24");
    expect(v.foreignCurrencies).toEqual([]);
  });

  it("values foreign holdings at today's rate and their cost at the trade-day rate", () => {
    const v = valueDepot(
      [cash("CASH_IN", 2000), inCurrency(trade("BUY", "AAPL", 10, 100), "USD", 0.8)],
      quotes({ AAPL: { price: 110, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    const [aapl] = v.holdings;
    expect(aapl.marketValue?.toString()).toBe("990");
    expect(aapl.depotCost.toString()).toBe("800");
    expect(aapl.convertedPnl?.toString()).toBe("190"); // price gain plus FX gain
    expect(v.cash.toString()).toBe("1200");
    expect(v.totalValue.toString()).toBe("2190");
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
    expect(v.excludedTickers).toEqual(["AAPL"]);
    // Its cost is invested but its value unknown, so a P&L would be a false loss
    expect(v.pnl).toBeNull();
    expect(v.pnlPct).toBeNull();
  });

  it("knows cash even without today's rate, since trades carry their own rate", () => {
    const v = valueDepot(
      [cash("CASH_IN", 1000), inCurrency(trade("BUY", "AAPL", 10, 60), "USD", 0.9)],
      quotes({ AAPL: { price: 70, currency: "USD" } }),
      rates({ USD: null }),
      "EUR",
    );
    expect(v.cash.toString()).toBe("460");
    expect(v.holdings[0].marketValue).toBeNull();
    expect(v.pnl).toBeNull();
    expect(v.missingFxRates).toBe(true);
  });

  it("adds dividends at their trade-day rate to the converted P&L", () => {
    const v = valueDepot(
      [
        inCurrency(trade("BUY", "AAPL", 10, 100), "USD", 0.9),
        inCurrency(cash("DIVIDEND", 10, "AAPL"), "USD", 0.8),
      ],
      quotes({ AAPL: { price: 100, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(v.holdings[0].convertedPnl?.toString()).toBe("8");
    expect(v.dividends.toString()).toBe("8");
  });

  it("flags holdings without a quote", () => {
    const v = valueDepot([trade("BUY", "XYZ", 1, 10)], quotes({ XYZ: null }), rates(), "EUR");
    expect(v.missingPrices).toBe(true);
    expect(v.holdings[0].pnl).toBeNull();
    expect(v.pnl).toBeNull();
    expect(toHoldingDto(v.holdings[0])).toMatchObject({ currency: null, currentPrice: null });
  });

  it("values a depot without deposits including its dividends", () => {
    const v = valueDepot(
      [trade("BUY", "SAP", 10, 50), cash("DIVIDEND", 20, "SAP")],
      quotes({ SAP: { price: 55, currency: "EUR" } }),
      rates(),
      "EUR",
    );
    expect(v.cash.toString()).toBe("20");
    expect(v.totalValue.toString()).toBe("570");
    expect(v.pnl?.toString()).toBe("70");
  });

  it("shows no gain when purchases exceed deposits and prices are unchanged", () => {
    const v = valueDepot(
      [cash("CASH_IN", 1000), trade("BUY", "SAP", 10, 200)],
      quotes({ SAP: { price: 200, currency: "EUR" } }),
      rates(),
      "EUR",
    );
    expect(v.cash.toString()).toBe("-1000");
    expect(v.pnl?.toString()).toBe("0");
  });

  // Bought in Frankfurt for euros, listed in Oslo in kroner
  it("shows the cost of a foreign share in the currency paid, without a gain in the other", () => {
    const v = valueDepot(
      [inCurrency(trade("BUY", "NEL.OL", 353, 1.412), "EUR", 1)],
      quotes({ "NEL.OL": { price: 1.77, currency: "NOK" } }),
      rates({ NOK: 0.0938 }),
      "EUR",
    );
    expect(toHoldingDto(v.holdings[0])).toMatchObject({
      avgCost: "1.4120",
      costCurrency: "EUR",
      currency: "NOK",
      nativeMarketValue: "624.81",
      convertedMarketValue: "58.61",
      unrealizedPnl: null,
      convertedPnl: "-439.83",
      unrealizedPnlPct: "-88.24",
    });
  });

  it("averages purchases in several currencies in the depot currency", () => {
    const v = valueDepot(
      [
        inCurrency(trade("BUY", "AAPL", 1, 100), "USD", 0.8),
        inCurrency(trade("BUY", "AAPL", 1, 100), "EUR", 1),
      ],
      quotes({ AAPL: { price: 110, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(toHoldingDto(v.holdings[0])).toMatchObject({
      avgCost: "90.0000",
      totalCost: "180.00",
      costCurrency: "EUR",
      unrealizedPnl: null,
      convertedPnl: "18.00",
    });
  });

  it("has no gain in the listing currency when a dividend came in another", () => {
    const v = valueDepot(
      [
        inCurrency(trade("BUY", "AAPL", 1, 100), "USD", 0.8),
        inCurrency(cash("DIVIDEND", 5, "AAPL"), "EUR", 1),
      ],
      quotes({ AAPL: { price: 110, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(v.holdings[0].pnl).toBeNull();
    expect(v.holdings[0].convertedPnl?.toNumber()).toBeCloseTo(24);
  });

  it("shows a currency gain when the price is unchanged but the rate rose", () => {
    const v = valueDepot(
      [inCurrency(trade("BUY", "AAPL", 10, 100), "USD", 0.8)],
      quotes({ AAPL: { price: 100, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(v.invested.toString()).toBe("800");
    expect(v.totalValue.toString()).toBe("900");
    expect(v.pnl?.toString()).toBe("100");
  });

  it("returns no percentage for a depot without invested capital", () => {
    expect(valueDepot([], quotes({}), rates(), "EUR").pnlPct).toBeNull();
  });
});

describe("valueDepot on one ticker's transactions", () => {
  it("values that position exactly like the whole depot (stock page = depot page)", () => {
    const aapl = [
      inCurrency(trade("BUY", "AAPL", 10, 100, 5), "USD", 0.9),
      inCurrency(cash("DIVIDEND", 12, "AAPL"), "USD", 0.85),
      inCurrency(trade("SELL", "AAPL", 4, 120), "USD", 0.95),
    ];
    const depot = [cash("CASH_IN", 5000), trade("BUY", "SAP", 5, 200), ...aapl];
    const q = quotes({
      AAPL: { price: 130, currency: "USD" },
      SAP: { price: 210, currency: "EUR" },
    });
    const fx = rates({ USD: 0.92 });

    const fromDepot = valueDepot(depot, q, fx, "EUR").holdings.find((h) => h.ticker === "AAPL");
    const fromTicker = valueDepot(aapl, q, fx, "EUR").holdings.find((h) => h.ticker === "AAPL");
    expect(fromDepot && toHoldingDto(fromDepot)).toEqual(fromTicker && toHoldingDto(fromTicker));
  });
});

describe("toHoldingDto", () => {
  it("serializes Decimals as fixed-point strings", () => {
    const v = valueDepot(
      [inCurrency(trade("BUY", "AAPL", 3, 100), "USD", 0.8)],
      quotes({ AAPL: { price: 110, currency: "USD" } }),
      rates({ USD: 0.9 }),
      "EUR",
    );
    expect(toHoldingDto(v.holdings[0])).toEqual({
      ticker: "AAPL",
      quantity: "3.000000",
      avgCost: "100.0000",
      totalCost: "300.00",
      costCurrency: "USD",
      currentPrice: "110.0000",
      unrealizedPnl: "30.00",
      unrealizedPnlPct: "23.75", // 57 / 240, same basis as convertedPnl
      currency: "USD",
      nativeMarketValue: "330.00",
      convertedMarketValue: "297.00",
      convertedPnl: "57.00", // 297 - 240
      fxRate: 0.9,
    });
  });
});
