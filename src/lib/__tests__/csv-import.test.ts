import Papa from "papaparse";
import { describe, expect, it } from "vitest";

import { importablePayloads, previewCsvRows, toCsvRow, transactionsToCsv } from "../csv-import";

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

describe("transactionsToCsv", () => {
  const trade = {
    date: "2024-03-01T00:00:00.000Z",
    ticker: "AAPL",
    type: "BUY",
    quantity: "10",
    price: "150.5",
    fees: "1",
    currency: "USD",
    notes: 'said "hi", then left',
  };
  const cashIn = { ...trade, ticker: null, type: "CASH_IN", quantity: null, notes: null };

  it("writes the import's columns with quoted fields", () => {
    const [header, first] = transactionsToCsv([trade]).split("\n");
    expect(header).toBe('"date","ticker","type","quantity","price","fees","currency","notes"');
    expect(first).toBe('"2024-03-01","AAPL","BUY","10","150.5","1","USD","said ""hi"", then left"');
  });

  it("defuses fields a spreadsheet would run as a formula, and the import restores them", () => {
    const csv = transactionsToCsv([{ ...trade, notes: '=HYPERLINK("x")' }]);
    expect(csv.split("\n")[1]).toContain('"\'=HYPERLINK(""x"")"');
    const { data } = Papa.parse<Record<string, string>>(csv, { header: true });
    expect(previewCsvRows(data, [])[0].raw.notes).toBe('=HYPERLINK("x")');
  });

  it("imports again as the same transactions", () => {
    const csv = transactionsToCsv([trade, cashIn]);
    const { data } = Papa.parse<Record<string, string>>(csv, { header: true });
    const rows = previewCsvRows(data, []);
    expect(rows.map((r) => r.errors)).toEqual([[], []]);
    expect(rows.map((r) => r.raw.notes)).toEqual(['said "hi", then left', ""]);
  });
});
