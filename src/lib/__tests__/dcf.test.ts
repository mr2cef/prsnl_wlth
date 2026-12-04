import { describe, it, expect } from "vitest";

import {
  computeDcf,
  computeMarginOfSafety,
  isDcfError,
  DCF_DEFAULTS,
  type DcfResult,
  type DcfError,
} from "@/lib/dcf";

describe("computeDcf", () => {
  const baseInputs = {
    baseFcf: 1_000_000,
    growthRate1: DCF_DEFAULTS.growthRate1,
    growthRate2: DCF_DEFAULTS.growthRate2,
    terminalGrowthRate: DCF_DEFAULTS.terminalGrowthRate,
    discountRate: DCF_DEFAULTS.discountRate,
    stage1Years: DCF_DEFAULTS.stage1Years,
    stage2Years: DCF_DEFAULTS.stage2Years,
    sharesOutstanding: 100_000,
  };

  it("returns positive intrinsic value for positive FCF with default inputs", () => {
    const result = computeDcf(baseInputs);
    expect(isDcfError(result)).toBe(false);
    expect((result as DcfResult).intrinsicValuePerShare).toBeGreaterThan(0);
  });

  it("returns error when discountRate === terminalGrowthRate", () => {
    const result = computeDcf({
      ...baseInputs,
      discountRate: 0.03,
      terminalGrowthRate: 0.03,
    });
    expect(isDcfError(result)).toBe(true);
    expect((result as DcfError).error).toBe("invalid_rates");
  });

  it("returns error when discountRate < terminalGrowthRate", () => {
    const result = computeDcf({
      ...baseInputs,
      discountRate: 0.02,
      terminalGrowthRate: 0.03,
    });
    expect(isDcfError(result)).toBe(true);
    expect((result as DcfError).error).toBe("invalid_rates");
  });

  it("returns error when sharesOutstanding === 0", () => {
    const result = computeDcf({ ...baseInputs, sharesOutstanding: 0 });
    expect(isDcfError(result)).toBe(true);
    expect((result as DcfError).error).toBe("invalid_shares");
  });

  it("returns error when sharesOutstanding < 0", () => {
    const result = computeDcf({ ...baseInputs, sharesOutstanding: -100 });
    expect(isDcfError(result)).toBe(true);
    expect((result as DcfError).error).toBe("invalid_shares");
  });

  it("returns negative intrinsic value for negative FCF", () => {
    const result = computeDcf({ ...baseInputs, baseFcf: -500_000 });
    expect(isDcfError(result)).toBe(false);
    expect((result as DcfResult).intrinsicValuePerShare).toBeLessThan(0);
  });

  it("returns higher intrinsic value with higher growthRate1", () => {
    const lowGrowth = computeDcf({ ...baseInputs, growthRate1: 0.05 });
    const highGrowth = computeDcf({ ...baseInputs, growthRate1: 0.2 });
    expect(isDcfError(lowGrowth)).toBe(false);
    expect(isDcfError(highGrowth)).toBe(false);
    expect((highGrowth as DcfResult).intrinsicValuePerShare).toBeGreaterThan(
      (lowGrowth as DcfResult).intrinsicValuePerShare,
    );
  });
});

describe("computeMarginOfSafety", () => {
  it("returns positive margin when intrinsic > market price", () => {
    const result = computeMarginOfSafety(150, 100);
    expect(result.marginPct).toBe(50);
    expect(result.marginDollar).toBe(50);
  });

  it("returns negative margin when market > intrinsic", () => {
    const result = computeMarginOfSafety(80, 100);
    expect(result.marginPct).toBe(-20);
    expect(result.marginDollar).toBe(-20);
  });

  it("returns 0 marginPct when marketPrice is 0", () => {
    const result = computeMarginOfSafety(150, 0);
    expect(result.marginPct).toBe(0);
  });
});
