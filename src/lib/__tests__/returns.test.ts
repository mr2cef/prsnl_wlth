import { describe, expect, it } from "vitest";

import { moneyWeightedGrowth, timeWeightedGrowth, type ValueStep } from "../returns";

const step = (value: number, flow = 0, remaining = 0): ValueStep => ({ value, flow, remaining });

describe("timeWeightedGrowth", () => {
  it("links the steps and ignores when money was paid in", () => {
    // +50%, then a large deposit, then -25%
    const { growth } = timeWeightedGrowth(100, [step(150), step(1150, 1000), step(862.5)]);
    expect(growth).toBeCloseTo(1.5 * 0.75);
  });

  it("does not count a withdrawal as a loss, also not of everything", () => {
    expect(timeWeightedGrowth(100, [step(60, -50)]).growth).toBeCloseTo(1.1);
    expect(timeWeightedGrowth(100, [step(0, -110), step(0)]).growth).toBeCloseTo(1.1);
  });

  it("finds the largest drop from a peak", () => {
    const { drawdown } = timeWeightedGrowth(100, [step(120), step(90), step(130), step(117)]);
    expect(drawdown).toBeCloseTo(-0.25);
    expect(timeWeightedGrowth(100, [step(110)]).drawdown).toBe(0);
  });
});

describe("moneyWeightedGrowth", () => {
  it("is the plain growth without flows", () => {
    expect(moneyWeightedGrowth(100, [step(110)])).toBeCloseTo(1.1);
    expect(moneyWeightedGrowth(100, [step(100)])).toBeCloseTo(1);
    expect(moneyWeightedGrowth(100, [step(20)])).toBeCloseTo(0.2);
  });

  it("weights a deposit by the time it was invested", () => {
    // 10,000 at 12% for the period and 5,000 at the same rate for half of it
    const end = 10_000 * 1.12 + 5_000 * 1.12 ** 0.5;
    expect(moneyWeightedGrowth(10_000, [step(15_200, 5_000, 0.5), step(end)])).toBeCloseTo(1.12);
  });

  it("falls below the time-weighted one when much was paid in before a loss", () => {
    const steps = [step(150, 0, 0.5), step(1150, 1000, 0.5), step(862.5)];
    expect(timeWeightedGrowth(100, steps).growth).toBeGreaterThan(1);
    expect(moneyWeightedGrowth(100, steps)).toBeLessThan(0.8);
  });

  it("finds the gain after everything was withdrawn, not a total loss", () => {
    expect(moneyWeightedGrowth(1000, [step(0, -1100, 0.5), step(0)])).toBeCloseTo(1.21);
  });

  it("is null without any money", () => {
    expect(moneyWeightedGrowth(0, [step(0)])).toBeNull();
  });
});
