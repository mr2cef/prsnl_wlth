import { describe, expect, it } from "vitest";

import {
  emptyTransactionForm,
  parseAmount,
  toTransactionPayload,
  toTransactionUpdatePayload,
  TransactionFormSchema,
  transactionFields,
  withThousandSeparators,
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

describe("parseAmount", () => {
  it.each([
    ["1234.5", 1234.5],
    ["1,234.5", 1234.5],
    [" 12 ", 12],
    [".5", 0.5],
    ["1e-7", 1e-7],
  ])("parses %j", (input, expected) => expect(parseAmount(input)).toBe(expected));

  it.each(["12,50", "1,00", "abc", "", "1.", "e5", "1e400", undefined])("rejects %j", (input) =>
    expect(parseAmount(input)).toBeNaN(),
  );
});

describe("TransactionFormSchema, hidden fields", () => {
  it("ignores values left in fields the type does not use", () => {
    const values = form({ type: "CASH_IN", amount: "100", quantity: "0", price: "abc" });
    expect(TransactionFormSchema.safeParse(values).success).toBe(true);
  });
});

describe("toTransactionPayload", () => {
  it("keeps fees for dividends", () => {
    const payload = toTransactionPayload(
      form({ type: "DIVIDEND", ticker: "AAPL", amount: "10", fees: "1.5" }),
    );
    expect(payload).toMatchObject({ price: 10, fees: 1.5 });
  });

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

describe("transactionFields", () => {
  it.each([
    ["BUY", { ticker: true, quantity: true, price: true, amount: false, fees: true }],
    ["DIVIDEND", { ticker: true, quantity: false, price: false, amount: true, fees: true }],
    ["CASH_IN", { ticker: false, quantity: false, price: false, amount: true, fees: false }],
  ] as const)("%s", (type, expected) => expect(transactionFields(type)).toEqual(expected));
});

describe("withThousandSeparators", () => {
  it.each([
    ["1234567.891", "1,234,567.891"],
    ["1,234", "1,234"],
    ["12", "12"],
    ["", ""],
    ["abc", "abc"],
    ["1.2.3", "1.2.3"],
    ["12,50", "12,50"],
    ["-0.5", "-0.5"],
    ["-1234", "-1,234"],
    [".5", ".5"],
    ["1e-7", "1e-7"],
  ])("%s → %s", (input, expected) => expect(withThousandSeparators(input)).toBe(expected));
});
