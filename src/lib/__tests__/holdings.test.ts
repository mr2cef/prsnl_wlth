import { describe, it, expect } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { computeCashBalance, computeHoldings, positionsByDepot } from "../holdings";
import { cash, inCurrency, trade } from "./fixtures";

describe("computeHoldings", () => {
  it("single BUY with fees computes correct quantity, avgCost, totalCost", () => {
    // 10 shares at 100.00 with 5.00 fees
    // effectiveCostPerShare = (10 * 100 + 5) / 10 = 100.50
    const result = computeHoldings([trade("BUY", "AAPL", 10, "100.00", "5.00")]);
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
      trade("BUY", "AAPL", 10, "100.00"),
      trade("BUY", "AAPL", 10, "120.00"),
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
      trade("BUY", "AAPL", 10, "100.00"),
      trade("SELL", "AAPL", 4, "110.00"),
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
      trade("BUY", "AAPL", 10, "100.00"),
      trade("SELL", "AAPL", 10, "120.00"),
    ]);
    expect(result.has("AAPL")).toBe(false);
  });

  it("SELL with no prior BUY is skipped defensively (no crash, no negative qty)", () => {
    // SELL without prior BUY — should be skipped
    const result = computeHoldings([trade("SELL", "AAPL", 5, "100.00")]);
    expect(result.has("AAPL")).toBe(false);
  });

  it("oversell (SELL qty > current qty) is skipped defensively", () => {
    // BUY 10@100 then SELL 15 — oversell should be skipped
    const result = computeHoldings([
      trade("BUY", "AAPL", 10, "100.00"),
      trade("SELL", "AAPL", 15, "110.00"),
    ]);
    const h = result.get("AAPL");
    // Original BUY 10 should remain (oversell was skipped)
    expect(h).toBeDefined();
    expect(h!.quantity.toFixed(2)).toBe("10.00");
  });

  it("two different tickers produce independent holdings", () => {
    // BUY AAPL 10@100 and SAP.DE 5@150
    const result = computeHoldings([
      trade("BUY", "AAPL", 10, "100.00"),
      trade("BUY", "SAP.DE", 5, "150.00"),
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

  it("keeps the depot-currency cost at the trade-day rates, pro rata after a SELL", () => {
    const holdings = computeHoldings([
      inCurrency(trade("BUY", "AAPL", 10, 100, 10), "USD", 0.8), // 1010 USD → 808 EUR
      inCurrency(trade("BUY", "AAPL", 10, 100), "USD", 0.9), // 1000 USD → 900 EUR
      inCurrency(trade("SELL", "AAPL", 5, 120), "USD", 1),
    ]);
    const aapl = holdings.get("AAPL");
    expect(aapl?.quantity.toString()).toBe("15");
    expect(aapl?.depotCost.toString()).toBe("1281"); // 1708 × 15/20
  });

  it("converts trades in a foreign currency to deposited cash at their trade-day rate", () => {
    const balance = computeCashBalance([
      cash("CASH_IN", 1000),
      inCurrency(trade("BUY", "AAPL", 5, 100, 2), "USD", 0.9), // 502 USD → 451.8 EUR
    ]);
    expect(balance.toString()).toBe("548.2");
  });

  it("BUY with zero fees uses price as avgCost exactly", () => {
    // BUY 10@100 with fees=0 → avgCost = 100 exactly
    const result = computeHoldings([trade("BUY", "AAPL", 10, "100.00", 0)]);
    const h = result.get("AAPL");
    expect(h).toBeDefined();
    expect(h!.avgCost.toFixed(2)).toBe("100.00");
  });
});

describe("computeCashBalance", () => {
  it("returns 0 for empty transactions", () => {
    expect(computeCashBalance([])).toEqual(new Prisma.Decimal("0"));
  });

  it("adds CASH_IN amount to cash balance", () => {
    const result = computeCashBalance([cash("CASH_IN", "500")]);
    expect(result).toEqual(new Prisma.Decimal("500"));
  });

  it("subtracts CASH_OUT amount from cash balance", () => {
    const result = computeCashBalance([cash("CASH_OUT", "200")]);
    expect(result).toEqual(new Prisma.Decimal("-200"));
  });

  it("handles multiple CASH_IN and CASH_OUT correctly", () => {
    const result = computeCashBalance([cash("CASH_IN", "1000"), cash("CASH_OUT", "300")]);
    expect(result).toEqual(new Prisma.Decimal("700"));
  });

  it("pays BUY cost (qty * price + fees) from deposited cash", () => {
    const result = computeCashBalance([
      cash("CASH_IN", "2000"),
      trade("BUY", "AAPL", "10", "150", "5"),
    ]);
    expect(result).toEqual(new Prisma.Decimal("495"));
  });

  it("adds SELL proceeds (qty * price - fees) to deposited cash", () => {
    const result = computeCashBalance([
      cash("CASH_IN", "100"),
      trade("SELL", "AAPL", "10", "160", "5"),
    ]);
    expect(result).toEqual(new Prisma.Decimal("1695"));
  });

  it("leaves cash untouched by trades in depots without deposits", () => {
    const result = computeCashBalance([
      trade("BUY", "AAPL", "10", "150", "5"),
      cash("DIVIDEND", "20", "AAPL"),
    ]);
    expect(result).toEqual(new Prisma.Decimal("20"));
  });

  it("adds DIVIDEND amount to cash balance", () => {
    const result = computeCashBalance([cash("DIVIDEND", "25.50", "AAPL")]);
    expect(result).toEqual(new Prisma.Decimal("25.50"));
  });

  it("handles mixed transaction types correctly", () => {
    // CASH_IN(1000) + BUY(qty=5, price=100, fees=5) + DIVIDEND(30)
    // = 1000 - (5*100+5) + 30
    // = 1000 - 505 + 30 = 525
    const result = computeCashBalance([
      cash("CASH_IN", "1000"),
      trade("BUY", "AAPL", "5", "100", "5"),
      cash("DIVIDEND", "30", "AAPL"),
    ]);
    expect(result).toEqual(new Prisma.Decimal("525"));
  });
});

describe("computeHoldings with nullable ticker/quantity", () => {
  it("correctly processes BUY transactions", () => {
    const holdings = computeHoldings([
      {
        type: "BUY",
        ticker: "AAPL",
        quantity: new Prisma.Decimal("10"),
        price: new Prisma.Decimal("150"),
        fees: new Prisma.Decimal("5"),
      },
    ]);
    expect(holdings.has("AAPL")).toBe(true);
    expect(holdings.get("AAPL")?.quantity).toEqual(new Prisma.Decimal("10"));
  });

  it("skips BUY transactions with null ticker", () => {
    const holdings = computeHoldings([
      {
        type: "BUY",
        ticker: null,
        quantity: new Prisma.Decimal("10"),
        price: new Prisma.Decimal("150"),
        fees: new Prisma.Decimal("5"),
      },
    ]);
    expect(holdings.size).toBe(0);
  });

  it("skips BUY transactions with null quantity", () => {
    const holdings = computeHoldings([
      {
        type: "BUY",
        ticker: "AAPL",
        quantity: null,
        price: new Prisma.Decimal("150"),
        fees: new Prisma.Decimal("5"),
      },
    ]);
    expect(holdings.size).toBe(0);
  });

  it("processes CASH_IN transactions without affecting holdings", () => {
    const holdings = computeHoldings([
      {
        type: "CASH_IN",
        ticker: null,
        quantity: null,
        price: new Prisma.Decimal("1000"),
        fees: new Prisma.Decimal("0"),
      },
    ]);
    expect(holdings.size).toBe(0);
  });
});

describe("positionsByDepot", () => {
  const inDepot = (depotId: string, txn: ReturnType<typeof trade>) => ({ ...txn, depotId });

  it("values the open position of each depot at the price", () => {
    const positions = positionsByDepot(
      [
        inDepot("a", trade("BUY", "AAPL", 10, 100)),
        inDepot("b", trade("BUY", "AAPL", 5, 200)),
        inDepot("a", trade("SELL", "AAPL", 4, 120)),
      ],
      "AAPL",
      new Prisma.Decimal(150),
    );
    expect(
      positions.map((p) => [
        p.depotId,
        p.quantity.toNumber(),
        p.pnl.toNumber(),
        p.pnlPct.toNumber(),
      ]),
    ).toEqual([
      ["a", 6, 300, 50],
      ["b", 5, -250, -25],
    ]);
  });

  it("leaves out closed positions", () => {
    const positions = positionsByDepot(
      [inDepot("a", trade("BUY", "AAPL", 1, 100)), inDepot("a", trade("SELL", "AAPL", 1, 110))],
      "AAPL",
      new Prisma.Decimal(150),
    );
    expect(positions).toEqual([]);
  });
});
