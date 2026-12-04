import { describe, expect, it } from "vitest";

import {
  emptyTransactionForm,
  toTransactionPayload,
  toTransactionUpdatePayload,
  TransactionFormSchema,
} from "../transaction-form";
import { TransactionInputSchema } from "../transactions";

const form = emptyTransactionForm;

describe("TransactionFormSchema", () => {
  it("requires ticker, quantity and price for trades", () => {
    const result = TransactionFormSchema.safeParse(form({ type: "BUY" }));
    const paths = result.error?.issues.map((i) => i.path[0]);
    expect(paths).toEqual(["ticker", "quantity", "price"]);
  });

  it("requires an amount for cash and a ticker for dividends", () => {
    expect(TransactionFormSchema.safeParse(form({ type: "CASH_IN", amount: "100" })).success).toBe(
      true,
    );
    const dividend = TransactionFormSchema.safeParse(form({ type: "DIVIDEND", amount: "5" }));
    expect(dividend.error?.issues.map((i) => i.path[0])).toEqual(["ticker"]);
  });

  it("accepts thousand separators", () => {
    const values = form({ type: "BUY", ticker: "AAPL", quantity: "1,000", price: "1,234.5" });
    expect(TransactionFormSchema.safeParse(values).success).toBe(true);
  });
});

describe("toTransactionPayload", () => {
  it("maps a trade and strips formatting", () => {
    const payload = toTransactionPayload(
      form({
        type: "BUY",
        ticker: "AAPL",
        quantity: "1,000",
        price: "12.5",
        fees: "1",
        currency: "usd",
      }),
    );
    expect(payload).toMatchObject({
      type: "BUY",
      ticker: "AAPL",
      quantity: 1000,
      price: 12.5,
      fees: 1,
      currency: "USD",
    });
  });

  it("sends the amount as price and no ticker, quantity or fees for cash", () => {
    const payload = toTransactionPayload(
      form({ type: "CASH_IN", ticker: "STALE", amount: "500", fees: "3" }),
    );
    expect(payload).toEqual({
      type: "CASH_IN",
      date: payload.date,
      currency: "EUR",
      notes: undefined,
      price: 500,
    });
  });

  it("produces payloads the server schema accepts", () => {
    const dividend = toTransactionPayload(form({ type: "DIVIDEND", ticker: "AAPL", amount: "5" }));
    expect(TransactionInputSchema.safeParse(dividend).success).toBe(true);
  });
});

describe("toTransactionUpdatePayload", () => {
  it("drops type and ticker and clears empty notes", () => {
    const payload = toTransactionUpdatePayload(
      form({ type: "BUY", ticker: "AAPL", quantity: "1", price: "2" }),
    );
    expect(payload).not.toHaveProperty("type");
    expect(payload).not.toHaveProperty("ticker");
    expect(payload.notes).toBeNull();
  });
});
