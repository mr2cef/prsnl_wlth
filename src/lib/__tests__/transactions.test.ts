import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import {
  TransactionInputSchema,
  TransactionUpdateSchema,
  changedRateInputs,
  toTransactionCreateData,
  toTransactionUpdateData,
} from "../transactions";

const RATE = new Prisma.Decimal("0.92");

const buy = {
  type: "BUY",
  ticker: " aapl ",
  date: "2026-01-05",
  quantity: "10",
  price: 150,
  currency: "usd",
};

describe("TransactionInputSchema", () => {
  it("normalizes ticker and currency, coerces numbers, defaults fees", () => {
    expect(TransactionInputSchema.parse(buy)).toMatchObject({
      ticker: "AAPL",
      quantity: 10,
      fees: 0,
      currency: "USD",
    });
  });

  it.each(["BUY", "SELL", "DIVIDEND"])("requires a ticker for %s", (type) => {
    const result = TransactionInputSchema.safeParse({ ...buy, type, ticker: undefined });
    expect(result.error?.issues[0]?.path).toEqual(["ticker"]);
  });

  it("rejects a ticker made of spaces", () => {
    expect(TransactionInputSchema.safeParse({ ...buy, ticker: "   " }).success).toBe(false);
  });

  it("requires a quantity for BUY and SELL, not for cash", () => {
    expect(TransactionInputSchema.safeParse({ ...buy, quantity: undefined }).success).toBe(false);
    const cashIn = { type: "CASH_IN", date: "2026-01-02", price: 1000, currency: "EUR" };
    expect(TransactionInputSchema.safeParse(cashIn).success).toBe(true);
  });

  it("rejects impossible dates", () => {
    expect(TransactionInputSchema.safeParse({ ...buy, date: "2024-13-45" }).success).toBe(false);
  });
});

describe("TransactionUpdateSchema", () => {
  it("rejects fields that cannot be changed", () => {
    expect(TransactionUpdateSchema.safeParse({ type: "SELL" }).success).toBe(false);
    expect(TransactionUpdateSchema.safeParse({ ticker: "MSFT" }).success).toBe(false);
  });
});

describe("toTransactionCreateData", () => {
  it("stores the date as UTC midnight and amounts as Decimal", () => {
    const data = toTransactionCreateData("d1", TransactionInputSchema.parse(buy), RATE);
    expect(data).toMatchObject({ depotId: "d1", ticker: "AAPL", notes: null });
    expect(String(data.fxRate)).toBe("0.92");
    expect((data.date as Date).toISOString()).toBe("2026-01-05T00:00:00.000Z");
    expect(String(data.quantity)).toBe("10");
    expect(String(data.fees)).toBe("0");
  });

  it("stores null ticker and quantity for cash transactions", () => {
    const input = TransactionInputSchema.parse({
      type: "CASH_IN",
      date: "2026-01-02",
      price: 1000,
      currency: "EUR",
    });
    expect(toTransactionCreateData("d1", input, RATE)).toMatchObject({
      ticker: null,
      quantity: null,
    });
  });
});

describe("toTransactionUpdateData", () => {
  it("contains the fields that were sent and the recomputed rate", () => {
    const data = toTransactionUpdateData(
      TransactionUpdateSchema.parse({ price: 155, notes: null }),
      RATE,
    );
    expect(Object.keys(data).sort()).toEqual(["fxRate", "notes", "price"]);
    expect(String(data.price)).toBe("155");
  });
});

describe("changedRateInputs", () => {
  const row = (id: string, currency: string, date: string) => ({
    id,
    currency,
    date: new Date(`${date}T00:00:00.000Z`),
  });
  const before = [row("a", "USD", "2026-03-04"), row("b", "EUR", "2026-03-05")];

  it("finds transactions added or changed in date or currency while rates loaded", () => {
    const after = [
      row("a", "USD", "2026-03-04"), // unchanged
      row("b", "USD", "2026-03-05"), // currency changed
      row("c", "USD", "2026-03-06"), // added
    ];
    expect(changedRateInputs(before, after).map((t) => t.id)).toEqual(["b", "c"]);
  });

  it("ignores deleted and unchanged transactions", () => {
    expect(changedRateInputs(before, [row("a", "USD", "2026-03-04")])).toEqual([]);
  });
});
