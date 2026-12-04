import { describe, it, expect } from "vitest";

import { convertAmount } from "@/lib/fx";

describe("convertAmount", () => {
  it("returns amount unchanged when fromCurrency === toCurrency", () => {
    const rates = new Map<string, number | null>();
    expect(convertAmount(100, "EUR", "EUR", rates)).toBe(100);
  });

  it("returns amount * rate when rate is available", () => {
    const rates = new Map<string, number | null>([["USD", 0.92]]);
    expect(convertAmount(100, "USD", "EUR", rates)).toBeCloseTo(92);
  });

  it("returns null when rate is null in the map", () => {
    const rates = new Map<string, number | null>([["USD", null]]);
    expect(convertAmount(100, "USD", "EUR", rates)).toBeNull();
  });

  it("returns null when fromCurrency is not in the map", () => {
    const rates = new Map<string, number | null>();
    expect(convertAmount(100, "USD", "EUR", rates)).toBeNull();
  });

  it("returns correct value for rate = 1 (identity in map, different currencies)", () => {
    const rates = new Map<string, number | null>([["GBP", 1]]);
    expect(convertAmount(50, "GBP", "EUR", rates)).toBe(50);
  });

  it("handles zero amount correctly (0 * rate = 0)", () => {
    const rates = new Map<string, number | null>([["USD", 0.92]]);
    expect(convertAmount(0, "USD", "EUR", rates)).toBe(0);
  });

  it("handles negative amounts (P&L losses)", () => {
    const rates = new Map<string, number | null>([["USD", 0.92]]);
    expect(convertAmount(-50, "USD", "EUR", rates)).toBeCloseTo(-46);
  });
});
