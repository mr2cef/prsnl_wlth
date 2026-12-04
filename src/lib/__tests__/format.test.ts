import { describe, expect, it } from "vitest";

import { formatNumber, formatCurrency, formatPercent, gainLossClass, priceChange } from "../format";

describe("formatNumber", () => {
  // Standard formatting (below 10k)
  it("formats with en-US thousand separators", () => {
    expect(formatNumber(1234.56)).toBe("1,234.56");
  });

  it("respects custom decimal places", () => {
    expect(formatNumber(1234.56, 0)).toBe("1,235");
  });

  it("formats just below compact threshold", () => {
    expect(formatNumber(9999.99)).toBe("9,999.99");
  });

  it("formats zero", () => {
    expect(formatNumber(0)).toBe("0.00");
  });

  it("formats small numbers", () => {
    expect(formatNumber(42.5)).toBe("42.50");
  });

  // Compact k notation (10k+)
  it("formats at compact threshold", () => {
    expect(formatNumber(10000)).toBe("10.0k");
  });

  it("formats compact k notation", () => {
    expect(formatNumber(12500)).toBe("12.5k");
  });

  it("rounds compact k to 1 decimal", () => {
    expect(formatNumber(99999)).toBe("100.0k");
  });

  it("formats negative compact k", () => {
    expect(formatNumber(-12500)).toBe("-12.5k");
  });

  // Compact M notation (1M+)
  it("formats million notation", () => {
    expect(formatNumber(1000000)).toBe("1.0M");
  });

  it("rounds million to 1 decimal", () => {
    expect(formatNumber(1234567)).toBe("1.2M");
  });

  it("formats negative millions", () => {
    expect(formatNumber(-2500000)).toBe("-2.5M");
  });

  // Edge cases / guards
  it("returns N/A for NaN", () => {
    expect(formatNumber(NaN)).toBe("N/A");
  });

  it("returns N/A for Infinity", () => {
    expect(formatNumber(Infinity)).toBe("N/A");
  });

  it("returns N/A for null", () => {
    expect(formatNumber(null as unknown as number)).toBe("N/A");
  });

  it("returns N/A for undefined", () => {
    expect(formatNumber(undefined as unknown as number)).toBe("N/A");
  });
});

describe("formatCurrency", () => {
  it("formats compact with EUR symbol suffix", () => {
    expect(formatCurrency(12500, "EUR")).toBe("12.5k€");
  });

  it("formats full precision with USD symbol suffix", () => {
    expect(formatCurrency(1234.56, "USD")).toBe("1,234.56$");
  });

  it("formats with GBP symbol suffix", () => {
    expect(formatCurrency(1234.56, "GBP")).toBe("1,234.56£");
  });

  it("returns N/A for NaN", () => {
    expect(formatCurrency(NaN, "EUR")).toBe("N/A");
  });

  it("formats zero with currency", () => {
    expect(formatCurrency(0, "EUR")).toBe("0.00€");
  });

  it("formats negative with currency", () => {
    expect(formatCurrency(-500, "USD")).toBe("-500.00$");
  });

  it("formats millions with currency", () => {
    expect(formatCurrency(1500000, "EUR")).toBe("1.5M€");
  });
});

describe("formatPercent", () => {
  it("formats positive with sign", () => {
    expect(formatPercent(12.345)).toBe("+12.35%");
  });

  it("formats negative", () => {
    expect(formatPercent(-5.1)).toBe("-5.10%");
  });

  it("formats zero with plus sign", () => {
    expect(formatPercent(0)).toBe("+0.00%");
  });

  it("returns N/A for NaN", () => {
    expect(formatPercent(NaN)).toBe("N/A");
  });

  it("returns N/A for Infinity", () => {
    expect(formatPercent(Infinity)).toBe("N/A");
  });

  it("respects custom decimals", () => {
    expect(formatPercent(12.3456, 1)).toBe("+12.3%");
  });
});

describe("missing values", () => {
  it("format as N/A", () => {
    expect(formatNumber(null)).toBe("N/A");
    expect(formatCurrency(undefined, "EUR")).toBe("N/A");
    expect(formatPercent(null)).toBe("N/A");
  });
});

describe("gainLossClass", () => {
  it.each([
    [12, "text-green-500"],
    [-0.5, "text-red-500"],
    [0, "text-muted-foreground"],
    [null, "text-muted-foreground"],
    [NaN, "text-muted-foreground"],
  ])("%s → %s", (value, expected) => expect(gainLossClass(value)).toBe(expected));
});

describe("priceChange", () => {
  it("labels a gain with sign, amount and percent", () => {
    expect(priceChange(100, 101.5, "USD")).toEqual({ label: "+1.50$ (+1.50%)", diff: 1.5 });
  });
  it("labels a loss without a currency", () => {
    expect(priceChange(200, 190, null)?.label).toBe("-10.00 (-5.00%)");
  });
  it("is null without a start price", () => {
    expect(priceChange(null, 10, "USD")).toBeNull();
    expect(priceChange(0, 10, "USD")).toBeNull();
  });
});
