import { describe, it, expect } from "vitest";

import { formatKpi, formatYield } from "@/lib/format-kpi";

describe("formatKpi", () => {
  it("returns N/A for null", () => expect(formatKpi(null)).toBe("N/A"));
  it("returns N/A for undefined", () => expect(formatKpi(undefined)).toBe("N/A"));
  it("returns N/A for NaN string", () => expect(formatKpi("abc")).toBe("N/A"));
  it("formats with thousand separators", () => expect(formatKpi("1234.56")).toBe("1,234.56"));
  it("formats to 2 decimal places by default", () => expect(formatKpi("28.5")).toBe("28.50"));
  it("respects custom decimals", () => expect(formatKpi("0.023456", 6)).toBe("0.023456"));
  it("uses compact notation for large values", () => expect(formatKpi("12500")).toBe("12.5k"));
  it("never returns 0 for null", () => expect(formatKpi(null)).not.toBe("0"));
});

describe("formatYield", () => {
  it("shows a fraction as a percentage", () => expect(formatYield("0.0231")).toBe("2.31%"));
  it("returns N/A for missing values", () => {
    expect(formatYield(null)).toBe("N/A");
    expect(formatYield("abc")).toBe("N/A");
  });
});
