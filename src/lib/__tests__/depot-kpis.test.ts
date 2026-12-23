import { addDays, format, parseISO } from "date-fns";
import { describe, expect, it } from "vitest";

import { depotKpis } from "../depot-kpis";
import type { ChartPoint } from "../performance-timeline";

const point = (
  date: string,
  invested: number,
  value: number,
  more: Partial<ChartPoint> = {},
): ChartPoint => ({
  date,
  investedCapital: invested,
  totalDepotValue: value,
  stockHoldings: value,
  cashBalance: 0,
  dividendAccumulated: 0,
  ...more,
});

/** One point per day; invested and value by day number. */
const daily = (
  start: string,
  days: number,
  invested: (day: number) => number,
  value: (day: number) => number,
) =>
  Array.from({ length: days + 1 }, (_, i) =>
    point(format(addDays(parseISO(start), i), "yyyy-MM-dd"), invested(i), value(i)),
  );

describe("depotKpis", () => {
  // 1,000 paid in, doubled after four years, then +10% in the last one
  const fiveYears = daily(
    "2021-01-01",
    1826,
    () => 1000,
    (day) => (day < 1461 ? 1000 + (day / 1461) * 1000 : 2000 + ((day - 1461) / 365) * 200),
  );

  it("counts the return of a range from its start, not from the first deposit", () => {
    const kpis = depotKpis(fiveYears, { from: "2025-01-01" });
    expect(kpis?.range).toMatchObject({ startValue: 2000, netDeposits: 0 });
    expect(kpis?.range.gainLoss).toBeCloseTo(200);
    expect(kpis?.range.moneyWeighted?.pct).toBeCloseTo(10);
    expect(kpis?.range.timeWeighted?.pct).toBeCloseTo(10);
    expect(kpis?.range.timeWeighted?.annualPct).toBeNull();
  });

  it("keeps the return since the start, per year over the whole time", () => {
    const { sinceStart } = depotKpis(fiveYears, { from: "2025-01-01" }) ?? {};
    expect(sinceStart).toMatchObject({ invested: 1000 });
    expect(sinceStart?.returnPct).toBeCloseTo(120);
    expect(sinceStart?.annualPct).toBeCloseTo((2.2 ** (1 / 5) - 1) * 100, 1);
  });

  it("starts from an empty depot when the range covers the first day", () => {
    const kpis = depotKpis(fiveYears, {});
    expect(kpis?.range).toMatchObject({ startValue: 0, netDeposits: 1000 });
    expect(kpis?.range.timeWeighted?.pct).toBeCloseTo(120);
    expect(kpis?.range.moneyWeighted?.pct).toBeCloseTo(120);
    expect(kpis?.range.moneyWeighted?.annualPct).toBeCloseTo(kpis?.sinceStart.annualPct ?? NaN);
  });

  it("does not take a deposit for a gain", () => {
    const deposit = daily(
      "2026-01-01",
      10,
      (day) => (day < 5 ? 1000 : 3000),
      (day) => (day < 5 ? 1000 : 3000),
    );
    const { range } = depotKpis(deposit, { from: "2026-01-02" }) ?? {};
    expect(range).toMatchObject({ startValue: 1000, netDeposits: 2000, gainLoss: 0 });
    expect(range?.moneyWeighted?.pct).toBeCloseTo(0);
    expect(range?.timeWeighted?.pct).toBeCloseTo(0);
    expect(range?.drawdownPct).toBeCloseTo(0);
  });

  it("counts the dividends of the range and ends with it", () => {
    const points = [
      point("2026-01-01", 100, 100, { dividendAccumulated: 5 }),
      point("2026-01-02", 100, 103, { dividendAccumulated: 8 }),
      point("2026-01-03", 100, 200, { dividendAccumulated: 20 }),
      point("2026-01-04", 100, 300, { dividendAccumulated: 90 }),
    ];
    const kpis = depotKpis(points, { from: "2026-01-02", to: "2026-01-03" });
    expect(kpis).toMatchObject({ marketValue: 200, range: { dividends: 12, gainLoss: 97 } });
  });

  it("has no returns over days with missing deposits, but later ones", () => {
    const short = { stockHoldings: 1000 };
    const points = [
      point("2026-01-01", 0, 0, short),
      point("2026-01-02", 0, 10, short),
      point("2026-01-03", 1000, 1000),
      point("2026-01-04", 1000, 1100),
    ];
    const all = depotKpis(points, {});
    expect(all).toMatchObject({
      cashShortUntil: "2026-01-02",
      range: { moneyWeighted: null, timeWeighted: null, drawdownPct: null },
      sinceStart: { gainLoss: 100, returnPct: null, annualPct: null },
    });
    const later = depotKpis(points, { from: "2026-01-03" });
    expect(later?.range.timeWeighted?.pct).toBeCloseTo(10);
  });

  it("tolerates cash a little below zero", () => {
    const points = [
      point("2026-01-01", 1000, 995, { stockHoldings: 1000 }),
      point("2026-01-02", 1000, 1095, { stockHoldings: 1100 }),
    ];
    expect(depotKpis(points, {})?.cashShortUntil).toBeNull();
  });

  it("names holdings valued at cost and still has returns", () => {
    const points = [
      point("2026-01-01", 100, 100),
      point("2026-01-02", 100, 110, { atCost: ["X"] }),
    ];
    const kpis = depotKpis(points, {});
    expect(kpis?.atCost).toEqual(["X"]);
    expect(kpis?.range.timeWeighted?.pct).toBeCloseTo(10);
  });

  it("is null without points and has no return for a single day after the start", () => {
    expect(depotKpis([], {})).toBeNull();
    expect(depotKpis(fiveYears, { from: "2030-01-01" })).toBeNull();
    const oneDay = depotKpis(fiveYears, { from: "2025-05-05", to: "2025-05-05" });
    expect(oneDay?.range).toMatchObject({ gainLoss: 0, moneyWeighted: null, timeWeighted: null });
  });
});
