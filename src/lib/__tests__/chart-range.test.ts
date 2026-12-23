import { describe, expect, it } from "vitest";

import { dateTickFormatter, filterByRange, presetRange } from "../chart-range";

const points = ["2026-01-01", "2026-06-01", "2026-12-01"].map((date) => ({ date }));

describe("presetRange", () => {
  const today = new Date(2026, 11, 6);

  it("counts back from today", () => {
    expect(presetRange("1M", today)).toEqual({ from: "2026-11-06" });
    expect(presetRange("1Y", today)).toEqual({ from: "2025-12-06" });
  });

  it("starts the year with the last close of the old one", () => {
    expect(presetRange("YTD", today)).toEqual({ from: "2025-12-31" });
    expect(presetRange("7D", today)).toEqual({ from: "2026-11-29" });
  });

  it("leaves All unbounded", () => {
    expect(presetRange("All", today)).toEqual({});
  });
});

describe("dateTickFormatter", () => {
  it("names days for short ranges and years for long ones", () => {
    const over = (from: string, to: string) => dateTickFormatter([{ date: from }, { date: to }]);
    expect(over("2026-12-01", "2026-12-08")("2026-12-05")).toBe("Dec 05");
    expect(over("2024-12-01", "2026-12-08")("2026-12-05")).toBe("Dec 26");
    expect(dateTickFormatter([])("2026-12-05")).toBe("Dec 05");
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
