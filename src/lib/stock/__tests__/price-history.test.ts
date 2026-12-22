import { describe, expect, it } from "vitest";

import { needsBackfill } from "../price-history";

const day = (d: string) => new Date(`${d}T00:00:00.000Z`);

describe("needsBackfill", () => {
  it("asks for an empty cache, even for a single day", () => {
    expect(needsBackfill(0, day("2026-01-05"), day("2026-01-05"))).toBe(true);
    expect(needsBackfill(0, day("2025-01-01"), day("2026-01-01"))).toBe(true);
  });

  it("accepts a year of trading days, but not half of one", () => {
    expect(needsBackfill(250, day("2025-01-01"), day("2026-01-01"))).toBe(false);
    expect(needsBackfill(125, day("2025-01-01"), day("2026-01-01"))).toBe(true);
  });
});
