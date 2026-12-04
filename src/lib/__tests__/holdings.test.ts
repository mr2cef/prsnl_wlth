import { describe, it, expect } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { computeHoldings } from "../holdings";

function buildTxn(
  ticker: string,
  type: string,
  qty: number | string,
  price: number | string,
  fees: number | string = 0,
) {
  return {
    ticker,
    type,
    quantity: new Prisma.Decimal(qty),
    price: new Prisma.Decimal(price),
    fees: new Prisma.Decimal(fees),
  };
}

describe("computeHoldings", () => {
  it("single BUY with fees computes correct quantity, avgCost, totalCost", () => {
    // 10 shares at 100.00 with 5.00 fees
    // effectiveCostPerShare = (10 * 100 + 5) / 10 = 100.50
    const result = computeHoldings([buildTxn("AAPL", "BUY", 10, "100.00", "5.00")]);
    const h = result.get("AAPL");
    expect(h).toBeDefined();
    expect(h!.quantity.toFixed(2)).toBe("10.00");
    expect(h!.avgCost.toFixed(2)).toBe("100.50");
    expect(h!.totalCost.toFixed(2)).toBe("1005.00");
  });

  it("two BUYs compute weighted average cost correctly", () => {
    // BUY 10@100 then BUY 10@120
    // qty = 20, totalCost = 10*100 + 10*120 = 2200, avgCost = 110
    const result = computeHoldings([
      buildTxn("AAPL", "BUY", 10, "100.00"),
      buildTxn("AAPL", "BUY", 10, "120.00"),
    ]);
    const h = result.get("AAPL");
    expect(h).toBeDefined();
    expect(h!.quantity.toFixed(2)).toBe("20.00");
    expect(h!.avgCost.toFixed(2)).toBe("110.00");
    expect(h!.totalCost.toFixed(2)).toBe("2200.00");
  });

  it("partial SELL reduces quantity, keeps avgCost unchanged", () => {
    // BUY 10@100 then SELL 4
    // remaining qty = 6, avgCost = 100 (unchanged), totalCost = 600
    const result = computeHoldings([
      buildTxn("AAPL", "BUY", 10, "100.00"),
      buildTxn("AAPL", "SELL", 4, "110.00"),
    ]);
    const h = result.get("AAPL");
    expect(h).toBeDefined();
    expect(h!.quantity.toFixed(2)).toBe("6.00");
    expect(h!.avgCost.toFixed(2)).toBe("100.00");
    expect(h!.totalCost.toFixed(2)).toBe("600.00");
  });

  it("complete SELL closes position and removes ticker from result map", () => {
    // BUY 10@100 then SELL 10 — position fully closed
    const result = computeHoldings([
      buildTxn("AAPL", "BUY", 10, "100.00"),
      buildTxn("AAPL", "SELL", 10, "120.00"),
    ]);
    expect(result.has("AAPL")).toBe(false);
  });

  it("SELL with no prior BUY is skipped defensively (no crash, no negative qty)", () => {
    // SELL without prior BUY — should be skipped
    const result = computeHoldings([buildTxn("AAPL", "SELL", 5, "100.00")]);
    expect(result.has("AAPL")).toBe(false);
  });

  it("oversell (SELL qty > current qty) is skipped defensively", () => {
    // BUY 10@100 then SELL 15 — oversell should be skipped
    const result = computeHoldings([
      buildTxn("AAPL", "BUY", 10, "100.00"),
      buildTxn("AAPL", "SELL", 15, "110.00"),
    ]);
    const h = result.get("AAPL");
    // Original BUY 10 should remain (oversell was skipped)
    expect(h).toBeDefined();
    expect(h!.quantity.toFixed(2)).toBe("10.00");
  });

  it("two different tickers produce independent holdings", () => {
    // BUY AAPL 10@100 and SAP.DE 5@150
    const result = computeHoldings([
      buildTxn("AAPL", "BUY", 10, "100.00"),
      buildTxn("SAP.DE", "BUY", 5, "150.00"),
    ]);
    expect(result.size).toBe(2);
    const aapl = result.get("AAPL");
    const sap = result.get("SAP.DE");
    expect(aapl).toBeDefined();
    expect(sap).toBeDefined();
    expect(aapl!.quantity.toFixed(2)).toBe("10.00");
    expect(sap!.quantity.toFixed(2)).toBe("5.00");
    expect(aapl!.avgCost.toFixed(2)).toBe("100.00");
    expect(sap!.avgCost.toFixed(2)).toBe("150.00");
  });

  it("BUY with zero fees uses price as avgCost exactly", () => {
    // BUY 10@100 with fees=0 → avgCost = 100 exactly
    const result = computeHoldings([buildTxn("AAPL", "BUY", 10, "100.00", 0)]);
    const h = result.get("AAPL");
    expect(h).toBeDefined();
    expect(h!.avgCost.toFixed(2)).toBe("100.00");
  });
});
