import { describe, expect, it } from "vitest";

import { filterByRange, presetRange } from "../chart-range";

const points = ["2026-01-01", "2026-06-01", "2026-12-01"].map((date) => ({ date }));

describe("presetRange", () => {
  const today = new Date(2026, 11, 6);

  it("counts back from today", () => {
    expect(presetRange("1M", today)).toEqual({ from: "2026-11-06" });
    expect(presetRange("1Y", today)).toEqual({ from: "2025-12-06" });
  });

  it("leaves All unbounded", () => {
    expect(presetRange("All", today)).toEqual({});
  });
});

describe("filterByRange", () => {
  it("keeps points within inclusive bounds", () => {
    const result = filterByRange(points, { from: "2026-06-01", to: "2026-12-01" });
    expect(result.map((p) => p.date)).toEqual(["2026-06-01", "2026-12-01"]);
  });

  it("treats a missing bound as open", () => {
    expect(filterByRange(points, { to: "2026-06-01" })).toHaveLength(2);
    expect(filterByRange(points, {})).toHaveLength(3);
  });

  it("returns nothing when no point falls into the range", () => {
    expect(filterByRange(points, { from: "2027-01-01" })).toEqual([]);
  });
});
