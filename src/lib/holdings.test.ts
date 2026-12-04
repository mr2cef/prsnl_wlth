import { describe, it, expect } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { computeHoldings, computeCashBalance, type TxnInput } from "./holdings";

// Helper to build TxnInput concisely
function txn(
  type: string,
  price: string,
  qty: string | null = null,
  ticker: string | null = null,
  fees: string = "0",
): TxnInput {
  return {
    type,
    ticker,
    quantity: qty !== null ? new Prisma.Decimal(qty) : null,
    price: new Prisma.Decimal(price),
    fees: new Prisma.Decimal(fees),
  };
}

describe("computeCashBalance", () => {
  it("returns 0 for empty transactions", () => {
    expect(computeCashBalance([])).toEqual(new Prisma.Decimal("0"));
  });

  it("adds CASH_IN amount to cash balance", () => {
    const result = computeCashBalance([txn("CASH_IN", "500")]);
    expect(result).toEqual(new Prisma.Decimal("500"));
  });

  it("subtracts CASH_OUT amount from cash balance", () => {
    const result = computeCashBalance([txn("CASH_OUT", "200")]);
    expect(result).toEqual(new Prisma.Decimal("-200"));
  });

  it("handles multiple CASH_IN and CASH_OUT correctly", () => {
    const result = computeCashBalance([txn("CASH_IN", "1000"), txn("CASH_OUT", "300")]);
    expect(result).toEqual(new Prisma.Decimal("700"));
  });

  it("subtracts BUY cost (qty * price + fees) from cash balance", () => {
    // 10 * 150 + 5 = 1505 subtracted from cash
    const result = computeCashBalance([txn("BUY", "150", "10", "AAPL", "5")]);
    expect(result).toEqual(new Prisma.Decimal("-1505"));
  });

  it("adds SELL proceeds (qty * price - fees) to cash balance", () => {
    // 10 * 160 - 5 = 1595 added to cash
    const result = computeCashBalance([txn("SELL", "160", "10", "AAPL", "5")]);
    expect(result).toEqual(new Prisma.Decimal("1595"));
  });

  it("adds DIVIDEND amount to cash balance", () => {
    const result = computeCashBalance([txn("DIVIDEND", "25.50", null, "AAPL")]);
    expect(result).toEqual(new Prisma.Decimal("25.50"));
  });

  it("handles mixed transaction types correctly", () => {
    // CASH_IN(1000) + BUY(qty=5, price=100, fees=5) + DIVIDEND(30)
    // = 1000 - (5*100+5) + 30
    // = 1000 - 505 + 30 = 525
    const result = computeCashBalance([
      txn("CASH_IN", "1000"),
      txn("BUY", "100", "5", "AAPL", "5"),
      txn("DIVIDEND", "30", null, "AAPL"),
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
