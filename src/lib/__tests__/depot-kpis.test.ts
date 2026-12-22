import { describe, expect, it } from "vitest";

import { depotKpis } from "../depot-kpis";
import type { ChartPoint } from "../performance-timeline";

const point = (date: string, invested: number, value: number, atCost?: string[]): ChartPoint => ({
  date,
  investedCapital: invested,
  totalDepotValue: value,
  stockHoldings: value,
  cashBalance: 0,
  dividendAccumulated: 0,
  ...(atCost && { atCost }),
});

describe("depotKpis", () => {
  it("takes the values of the last point", () => {
    expect(depotKpis([point("2026-01-01", 500, 500), point("2026-03-01", 1000, 1100)])).toEqual({
      invested: 1000,
      marketValue: 1100,
      gainLoss: 100,
      returnPct: 10,
      cagrPct: null,
      atCost: [],
    });
  });

  it("annualizes from a year on", () => {
    const twoYears = depotKpis([point("2024-01-01", 1000, 1000), point("2026-01-01", 1000, 1210)]);
    expect(twoYears?.cagrPct).toBeCloseTo(10, 1);
    const days364 = depotKpis([point("2025-01-01", 1000, 1000), point("2025-12-31", 1000, 1210)]);
    expect(days364?.cagrPct).toBeNull();
    const days365 = depotKpis([point("2025-01-01", 1000, 1000), point("2026-01-01", 1000, 1210)]);
    expect(days365?.cagrPct).toBeCloseTo(21, 0);
  });

  it("has no gain while holdings are valued at cost", () => {
    const kpis = depotKpis([
      point("2024-01-01", 1000, 1000),
      point("2026-01-01", 1000, 1000, ["X"]),
    ]);
    expect(kpis).toMatchObject({ gainLoss: null, returnPct: null, cagrPct: null, atCost: ["X"] });
  });

  it("has a gain but no return without invested capital, and nothing without points", () => {
    const kpis = depotKpis([point("2024-01-01", 0, 0), point("2026-01-01", 0, 50)]);
    expect(kpis).toMatchObject({ gainLoss: 50, returnPct: null, cagrPct: null });
    expect(depotKpis([])).toBeNull();
  });
});
