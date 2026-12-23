import { describe, expect, it } from "vitest";

import {
  formatBytes,
  formatCompact,
  formatDate,
  formatDateTime,
  formatUnvalued,
  formatQuantity,
  formatNumber,
  formatCurrency,
  formatPercent,
  gainLossClass,
  priceChange,
} from "../format";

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

  it("keeps full precision for large values", () => {
    expect(formatNumber(12487.3)).toBe("12,487.30");
    expect(formatNumber(1234567)).toBe("1,234,567.00");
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

describe("formatCompact", () => {
  it("stays exact below 10k", () => expect(formatCompact(9999.99)).toBe("9,999.99"));
  it("uses k from 10k", () => expect(formatCompact(10000)).toBe("10.0k"));
  it("rounds k to 1 decimal", () => expect(formatCompact(99999)).toBe("100.0k"));
  it("keeps the sign", () => expect(formatCompact(-12500)).toBe("-12.5k"));
  it("uses M from 1M", () => expect(formatCompact(1234567)).toBe("1.2M"));
  it("returns N/A when missing", () => expect(formatCompact(null)).toBe("N/A"));
});

const NBSP = "\u00a0";

describe("formatCurrency", () => {
  it("formats full precision by default", () => {
    expect(formatCurrency(12500, "EUR")).toBe(`12,500.00${NBSP}€`);
  });

  it("formats compact on request", () => {
    expect(formatCurrency(12500, "EUR", { compact: true })).toBe(`12.5k${NBSP}€`);
    expect(formatCurrency(1500000, "EUR", { compact: true })).toBe(`1.5M${NBSP}€`);
  });

  it("keeps the stored precision when precise", () => {
    expect(formatCurrency(0.0042, "USD", { precise: true })).toBe(`0.0042${NBSP}$`);
    expect(formatCurrency(12.5, "EUR", { precise: true })).toBe(`12.50${NBSP}€`);
  });

  it("adds a plus sign to gains when signed", () => {
    expect(formatCurrency(12.5, "EUR", { signed: true })).toBe(`+12.50${NBSP}€`);
    expect(formatCurrency(-12.5, "EUR", { signed: true })).toBe(`-12.50${NBSP}€`);
    expect(formatCurrency(0, "EUR", { signed: true })).toBe(`0.00${NBSP}€`);
  });

  it("formats full precision with USD symbol suffix", () => {
    expect(formatCurrency(1234.56, "USD")).toBe(`1,234.56${NBSP}$`);
  });

  it("formats with GBP symbol suffix", () => {
    expect(formatCurrency(1234.56, "GBP")).toBe(`1,234.56${NBSP}£`);
  });

  it("returns N/A for NaN", () => {
    expect(formatCurrency(NaN, "EUR")).toBe("N/A");
  });

  it("formats zero with currency", () => {
    expect(formatCurrency(0, "EUR")).toBe(`0.00${NBSP}€`);
  });

  it("formats negative with currency", () => {
    expect(formatCurrency(-500, "USD")).toBe(`-500.00${NBSP}$`);
  });
});

describe("formatPercent", () => {
  it("formats positive with sign", () => {
    expect(formatPercent(12.345)).toBe("+12.35%");
  });

  it("formats negative", () => {
    expect(formatPercent(-5.1)).toBe("-5.10%");
  });

  it("formats zero without sign", () => {
    expect(formatPercent(0)).toBe("0.00%");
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
    [12, "text-gain"],
    [-0.5, "text-loss"],
    [0, "text-muted-foreground"],
    [null, "text-muted-foreground"],
    [NaN, "text-muted-foreground"],
  ])("%s → %s", (value, expected) => expect(gainLossClass(value)).toBe(expected));
});

describe("priceChange", () => {
  it("labels a gain with sign, amount and percent", () => {
    expect(priceChange(100, 101.5, "USD")).toEqual({ label: `+1.50${NBSP}$ (+1.50%)`, diff: 1.5 });
  });
  it("labels a loss without a currency", () => {
    expect(priceChange(200, 190, null)?.label).toBe("-10.00 (-5.00%)");
  });
  it("is null without a start price", () => {
    expect(priceChange(null, 10, "USD")).toBeNull();
    expect(priceChange(0, 10, "USD")).toBeNull();
  });
});

describe("formatQuantity", () => {
  it("strips trailing zeros", () => expect(formatQuantity("12.500000")).toBe("12.5"));
  it("drops a bare decimal point", () => expect(formatQuantity("10.000")).toBe("10"));
  it("adds thousands separators", () => expect(formatQuantity(12500)).toBe("12,500"));
  it("hides float noise", () => expect(formatQuantity(0.1 + 0.2)).toBe("0.3"));
  it("never uses exponent notation", () => expect(formatQuantity(1e-7)).toBe("0.0000001"));
});

describe("values that round to zero", () => {
  it("lose their minus sign", () => {
    expect(formatNumber(-0.001)).toBe("0.00");
    expect(formatPercent(-0.001)).toBe("0.00%");
    expect(formatCurrency(-0.001, "USD", { signed: true })).toBe(`0.00${NBSP}$`);
  });
  it("get no plus sign", () => {
    expect(formatPercent(0.001)).toBe("0.00%");
    expect(formatCurrency(0.001, "USD", { signed: true })).toBe(`0.00${NBSP}$`);
  });
});

describe("formatCompact for large figures", () => {
  it("moves up a unit when rounding reaches 1000", () => {
    expect(formatCompact(999_960_000)).toBe("1.0B");
    expect(formatCompact(999_960)).toBe("1.0M");
    expect(formatCompact(999_940_000)).toBe("999.9M");
  });
  it("uses B and T", () => {
    expect(formatCompact(478_834_000_000)).toBe("478.8B");
    expect(formatCompact(5_040_487_500_000)).toBe("5.0T");
  });
});

describe("formatDate", () => {
  it("formats Date and ISO string alike", () => {
    expect(formatDate(new Date(2026, 11, 4))).toBe("04 Dec 2026");
    expect(formatDate("2026-03-01T12:00:00Z")).toBe("01 Mar 2026");
  });
  it("reads a date-only string as local date, not UTC", () => {
    expect(formatDate("2026-03-01")).toBe("01 Mar 2026");
  });
});

describe("formatDateTime", () => {
  it("shows the time in the given zone", () => {
    expect(formatDateTime("2026-12-24T23:30:00Z", "Europe/Berlin")).toBe("25 Dec 2026, 00:30");
  });
});

describe("formatBytes", () => {
  it("uses KB below a megabyte", () => {
    expect(formatBytes(1200)).toBe("2 KB");
    expect(formatBytes(12_400_000)).toBe("12.4 MB");
  });
});

describe("formatUnvalued", () => {
  it("names up to two tickers and counts the rest", () => {
    expect(formatUnvalued([], "excluded")).toBeUndefined();
    expect(formatUnvalued(["AAPL"], "excluded")).toBe("excl. AAPL");
    expect(formatUnvalued(["AAPL", "MSFT", "SAP", "ASML"], "excluded")).toBe("excl. AAPL, MSFT +2");
    expect(formatUnvalued(["AAPL"], "at cost")).toBe("AAPL at cost");
  });
});
