import { describe, expect, it } from "vitest";

import { importablePayloads, previewCsvRows, toCsvRow } from "../csv-import";

const row = (overrides: Record<string, string> = {}) => ({
  date: "2024-03-01",
  ticker: "aapl",
  type: "buy",
  quantity: "10",
  price: "150.5",
  fees: "1",
  currency: "USD",
  notes: "",
  ...overrides,
});

describe("toCsvRow", () => {
  it("fills missing columns and defaults fees to 0", () => {
    expect(toCsvRow({ date: " 2024-01-01 " })).toMatchObject({
      date: "2024-01-01",
      ticker: "",
      fees: "0",
    });
  });
});

describe("previewCsvRows", () => {
  it("turns a valid trade into a payload", () => {
    const [r] = previewCsvRows([row()], []);
    expect(r.errors).toEqual([]);
    expect(r.payload).toMatchObject({
      type: "BUY",
      ticker: "AAPL",
      quantity: 10,
      price: 150.5,
      fees: 1,
    });
  });

  it("reads the price column as the amount for cash and dividends", () => {
    const [r] = previewCsvRows(
      [row({ type: "CASH_IN", ticker: "", quantity: "", price: "500" })],
      [],
    );
    expect(r.payload).toMatchObject({ type: "CASH_IN", price: 500 });
    expect(r.payload).not.toHaveProperty("ticker");
  });

  it("reports schema errors per column", () => {
    const [r] = previewCsvRows([row({ quantity: "", price: "12,50", date: "01.03.2024" })], []);
    expect(r.errors).toEqual(
      expect.arrayContaining([
        "Invalid date (expected YYYY-MM-DD)",
        "quantity: Required",
        "price: Must be positive",
      ]),
    );
    expect(r.payload).toBeNull();
  });

  it("reports a missing date once", () => {
    expect(previewCsvRows([row({ date: "" })], [])[0].errors).toEqual([
      "Invalid date (expected YYYY-MM-DD)",
    ]);
  });

  it("rejects unknown types", () => {
    expect(previewCsvRows([row({ type: "SWAP" })], [])[0].errors[0]).toMatch(/Invalid type/);
  });

  it("flags rows that already exist", () => {
    const existing = [
      {
        date: "2024-03-01T00:00:00.000Z",
        type: "BUY",
        ticker: "AAPL",
        price: "150.50",
        quantity: "10",
      },
    ];
    const rows = previewCsvRows([row(), row({ quantity: "11" })], existing);
    expect(rows.map((r) => r.isDuplicate)).toEqual([true, false]);
    expect(importablePayloads(rows)).toHaveLength(1);
  });
});
