import { describe, it, expect } from "vitest";

import {
  computeDcf,
  buildDcfDraft,
  computeMarginOfSafety,
  computeSensitivity,
  toDcfInputs,
  valueWithDcf,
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

describe("buildDcfDraft", () => {
  const api = { fcf: 100, sharesOutstanding: 10 };

  it("uses API data and defaults without an override", () => {
    expect(buildDcfDraft(api, null)).toEqual({
      ...DCF_DEFAULTS,
      baseFcf: 100,
      sharesOutstanding: 10,
    });
  });

  it("prefers set override fields and keeps defaults for null ones", () => {
    const draft = buildDcfDraft(api, {
      baseFcf: 50,
      growthRate1: 0.2,
      growthRate2: null,
      terminalGrowthRate: null,
      discountRate: null,
      stage1Years: null,
      stage2Years: 3,
    });
    expect(draft).toMatchObject({
      baseFcf: 50,
      growthRate1: 0.2,
      growthRate2: DCF_DEFAULTS.growthRate2,
      stage2Years: 3,
    });
  });
});

describe("toDcfInputs", () => {
  it("is null while FCF or shares are missing", () => {
    expect(toDcfInputs(buildDcfDraft({ fcf: null, sharesOutstanding: 10 }, null))).toBeNull();
    expect(toDcfInputs(buildDcfDraft({ fcf: 100, sharesOutstanding: null }, null))).toBeNull();
  });
});

describe("valueWithDcf", () => {
  const inputs = { ...DCF_DEFAULTS, baseFcf: 100, sharesOutstanding: 10 };

  it("adds the margin of safety against the price", () => {
    const v = valueWithDcf(inputs, 50);
    if (isDcfError(v)) throw new Error("unexpected error");
    expect(v.margin?.marginDollar).toBeCloseTo(v.intrinsicValuePerShare - 50);
  });

  it("has no margin without a price", () => {
    const v = valueWithDcf(inputs, null);
    expect(!isDcfError(v) && v.margin).toBeNull();
  });
});

describe("computeSensitivity", () => {
  const inputs = { ...DCF_DEFAULTS, baseFcf: 100, sharesOutstanding: 10 };

  it("centers a 5×5 grid on the inputs", () => {
    const t = computeSensitivity(inputs, 50);
    expect(t.discountRates).toEqual([0.08, 0.09, 0.1, 0.11, 0.12]);
    expect(t.terminalGrowthRates).toEqual([0.01, 0.02, 0.03, 0.04, 0.05]);
    const center = valueWithDcf(inputs, 50);
    expect(t.values[2][2]).toEqual(center);
  });

  it("marks invalid cells (discount rate ≤ growth) as null", () => {
    const t = computeSensitivity({ ...inputs, discountRate: 0.04 }, 50);
    // discount 0.02 vs growth 0.05
    expect(t.values[4][0]).toBeNull();
  });

  it("shifts the window instead of going below 0, keeping the input on the axis", () => {
    const t = computeSensitivity({ ...inputs, terminalGrowthRate: 0.01 }, null);
    expect(t.terminalGrowthRates).toEqual([0, 0.01, 0.02, 0.03, 0.04]);
  });

  it("centers on a negative growth rate", () => {
    const t = computeSensitivity({ ...inputs, terminalGrowthRate: -0.02 }, null);
    expect(t.terminalGrowthRates).toEqual([-0.04, -0.03, -0.02, -0.01, 0]);
  });
});
