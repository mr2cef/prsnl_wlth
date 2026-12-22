import { eachDayOfInterval, format } from "date-fns";
import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";
import { MAX_DAILY_DAYS } from "@/lib/chart-range";

import {
  convertPrices,
  firstTradeByTicker,
  replayTimeline,
  firstChangedDay,
  thinTimeline,
  tickersFrom,
  timelineBasis,
  type ChartPoint,
  type PriceMap,
  type TimelineTransaction,
} from "../performance-timeline";
import { cash, trade } from "./fixtures";

const on = (day: number, txn: ReturnType<typeof trade>): TimelineTransaction => ({
  ...txn,
  date: new Date(2026, 0, day),
});
const days = (from: number, to: number) =>
  eachDayOfInterval({ start: new Date(2026, 0, from), end: new Date(2026, 0, to) });
const closes = (byDay: Record<number, number>) =>
  new Map(
    Object.entries(byDay).map(([d, c]) => [`2026-01-${d.padStart(2, "0")}`, new Prisma.Decimal(c)]),
  );

describe("replayTimeline", () => {
  it("values held shares at the close of each day", () => {
    const prices: PriceMap = new Map([["AAA", closes({ 5: 10, 6: 12 })]]);
    const points = replayTimeline([on(5, trade("BUY", "AAA", 2, 10))], days(5, 6), prices);
    expect(points.map((p) => p.stockHoldings)).toEqual([20, 24]);
  });

  it("carries the last close over a day without a close", () => {
    // AAA has no close on the 6th (holiday of its exchange), BBB has one
    const prices: PriceMap = new Map([
      ["AAA", closes({ 5: 10, 7: 11 })],
      ["BBB", closes({ 5: 1, 6: 2, 7: 3 })],
    ]);
    const txns = [on(5, trade("BUY", "AAA", 1, 10)), on(5, trade("BUY", "BBB", 1, 1))];
    const points = replayTimeline(txns, days(5, 7), prices);
    expect(points.map((p) => p.date)).toEqual(["2026-01-05", "2026-01-06", "2026-01-07"]);
    expect(points.map((p) => p.stockHoldings)).toEqual([11, 12, 14]);
  });

  it("values a ticker without any close at its last trade price", () => {
    const prices: PriceMap = new Map([["CERT", closes({})]]);
    const txns = [on(5, trade("BUY", "CERT", 10, 2)), on(7, trade("BUY", "CERT", 10, 3))];
    const points = replayTimeline(txns, days(5, 8), prices);
    expect(points.map((p) => p.stockHoldings)).toEqual([20, 20, 60, 60]);
    expect(points.at(-1)?.atCost).toEqual(["CERT"]);
  });

  it("reports no ticker at cost once each has a close", () => {
    const prices: PriceMap = new Map([["AAA", closes({ 5: 10 })]]);
    const points = replayTimeline([on(5, trade("BUY", "AAA", 1, 9))], days(5, 6), prices);
    expect(points.every((p) => p.atCost === undefined)).toBe(true);
  });

  it("prefers a close over the trade price once one is known", () => {
    const prices: PriceMap = new Map([["AAA", closes({ 6: 15 })]]);
    const txns = [on(5, trade("BUY", "AAA", 1, 10)), on(7, trade("BUY", "AAA", 1, 20))];
    const points = replayTimeline(txns, days(5, 7), prices);
    expect(points.map((p) => p.stockHoldings)).toEqual([10, 15, 30]);
  });

  it("applies transactions before the first day", () => {
    const prices: PriceMap = new Map([["AAA", closes({ 10: 5 })]]);
    const txns: TimelineTransaction[] = [
      { ...cash("CASH_IN", 100), date: new Date(2026, 0, 1) },
      on(2, trade("BUY", "AAA", 4, 5)),
    ];
    const [point] = replayTimeline(txns, days(10, 10), prices);
    expect(point).toMatchObject({ stockHoldings: 20, cashBalance: 80, totalDepotValue: 100 });
  });

  it("starts from the last close before the first day", () => {
    // The first day is a Saturday; the close is from Friday
    const prices: PriceMap = new Map([["AAA", closes({ 9: 100 })]]);
    const [point] = replayTimeline([on(2, trade("BUY", "AAA", 1, 10))], days(10, 10), prices);
    expect(point.stockHoldings).toBe(100);
  });

  it("converts the trade price fallback into the depot currency", () => {
    const prices: PriceMap = new Map([["CERT", closes({})]]);
    const txn = { ...on(5, trade("BUY", "CERT", 10, 100)), fxRate: new Prisma.Decimal("0.9") };
    const [point] = replayTimeline([txn], days(5, 5), prices);
    expect(point.stockHoldings).toBe(900);
  });

  it("skips an oversell like computeHoldings", () => {
    const prices: PriceMap = new Map([["AAA", closes({ 5: 10 })]]);
    const txns = [on(5, trade("BUY", "AAA", 10, 10)), on(5, trade("SELL", "AAA", 15, 10))];
    const [point] = replayTimeline(txns, days(5, 5), prices);
    expect(point.stockHoldings).toBe(100);
  });
});

describe("convertPrices", () => {
  const rates: Record<string, Record<string, number>> = {
    USD: { "2026-01-05": 0.9, "2026-01-06": 0.8 },
    GBP: { "2026-01-05": 1.2 },
  };
  const rateOn = (currency: string, day: string) =>
    currency === "EUR" ? 1 : (rates[currency]?.[day] ?? null);
  const listed = (currency: string, byDay: Record<number, number>) =>
    new Map([...closes(byDay)].map(([day, close]) => [day, { close, currency }]));
  const values = (prices: PriceMap, ticker: string) =>
    [...(prices.get(ticker)?.values() ?? [])].map(Number);

  it("converts each close at the rate of its day", () => {
    const result = convertPrices(new Map([["AAPL", listed("USD", { 5: 100, 6: 100 })]]), rateOn);
    expect(values(result, "AAPL")).toEqual([90, 80]);
  });

  it("uses the currency of each close, not one per ticker", () => {
    const mixed = new Map([
      ...listed("USD", { 5: 100 }),
      ...new Map([...listed("EUR", { 6: 100 })]),
    ]);
    expect(values(convertPrices(new Map([["X", mixed]]), rateOn), "X")).toEqual([90, 100]);
  });

  it("drops a close without a rate instead of adding it unconverted", () => {
    const result = convertPrices(new Map([["AAPL", listed("USD", { 5: 100, 7: 100 })]]), rateOn);
    expect([...(result.get("AAPL")?.keys() ?? [])]).toEqual(["2026-01-05"]);
  });

  it("keeps closes in the depot currency", () => {
    const result = convertPrices(new Map([["SAP.DE", listed("EUR", { 5: 200 })]]), rateOn);
    expect(values(result, "SAP.DE")).toEqual([200]);
  });
});

describe("firstTradeByTicker", () => {
  it("keeps the earliest BUY or SELL per ticker, in any order", () => {
    const first = firstTradeByTicker([
      { ...trade("BUY", "AAPL", 1, 100), date: new Date(2024, 5, 1) },
      { ...trade("BUY", "MSFT", 1, 100), date: new Date(2022, 0, 3) },
      { ...trade("SELL", "AAPL", 1, 120), date: new Date(2023, 2, 1) },
    ]);
    expect(first).toEqual(
      new Map([
        ["AAPL", new Date(2023, 2, 1)],
        ["MSFT", new Date(2022, 0, 3)],
      ]),
    );
  });

  it("ignores cash and dividends, also with a ticker", () => {
    const first = firstTradeByTicker([
      { ...cash("CASH_IN", 1000), date: new Date(2020, 0, 1) },
      { ...cash("DIVIDEND", 5, "AAPL"), date: new Date(2021, 0, 1) },
      { ...trade("BUY", "AAPL", 1, 100), date: new Date(2022, 0, 1) },
    ]);
    expect(first).toEqual(new Map([["AAPL", new Date(2022, 0, 1)]]));
  });
});

describe("timelineBasis and firstChangedDay", () => {
  const txns = [on(5, cash("CASH_IN", 1000)), on(10, trade("BUY", "AAPL", 2, 100))];
  const basis = timelineBasis(txns, "EUR");

  it("finds nothing changed for the same transactions in any order", () => {
    expect(firstChangedDay(basis, timelineBasis([...txns].reverse(), "EUR"))).toBeNull();
  });

  it("finds the day of an edited transaction", () => {
    const edited = [txns[0], on(10, trade("BUY", "AAPL", 3, 100))];
    expect(firstChangedDay(basis, timelineBasis(edited, "EUR"))).toBe("2026-01-10");
  });

  it("finds the day of an added transaction between the others", () => {
    const added = [...txns, on(7, cash("CASH_IN", 500))];
    expect(firstChangedDay(basis, timelineBasis(added, "EUR"))).toBe("2026-01-07");
  });

  it("finds the day of a deleted last transaction", () => {
    expect(firstChangedDay(basis, timelineBasis([txns[0]], "EUR"))).toBe("2026-01-10");
  });

  it("finds an earlier start, so no stored day remains", () => {
    const earlier = [on(2, cash("CASH_IN", 1)), ...txns];
    expect(firstChangedDay(basis, timelineBasis(earlier, "EUR"))).toBe("2026-01-02");
  });

  it("finds everything changed with the depot currency", () => {
    expect(firstChangedDay(basis, timelineBasis(txns, "USD"))).toBe("");
  });
});

describe("tickersFrom", () => {
  const start = new Date(2026, 0, 10);

  it("drops a ticker sold out before the start", () => {
    const txns = [on(1, trade("BUY", "AAPL", 2, 100)), on(5, trade("SELL", "AAPL", 2, 110))];
    expect(tickersFrom(txns, start).has("AAPL")).toBe(false);
  });

  it("keeps a ticker still held or sold out from the start on", () => {
    const txns = [
      on(1, trade("BUY", "AAPL", 2, 100)),
      on(1, trade("BUY", "MSFT", 1, 300)),
      on(12, trade("SELL", "MSFT", 1, 310)),
    ];
    expect([...tickersFrom(txns, start).keys()].sort()).toEqual(["AAPL", "MSFT"]);
  });

  it("keeps a ticker after an oversell, which replayTimeline skips", () => {
    const txns = [on(1, trade("BUY", "AAPL", 2, 100)), on(5, trade("SELL", "AAPL", 3, 110))];
    expect(tickersFrom(txns, start).get("AAPL")).toEqual(new Date(2026, 0, 1));
  });
});

describe("timelineBasis deposit rule", () => {
  it("changes every day when the first deposit is added", () => {
    const buys = [on(5, trade("BUY", "AAPL", 2, 100))];
    const withDeposit = [...buys, on(20, cash("CASH_IN", 1000))];
    expect(firstChangedDay(timelineBasis(buys, "EUR"), timelineBasis(withDeposit, "EUR"))).toBe("");
  });
});

describe("thinTimeline", () => {
  const series = (start: string, count: number): ChartPoint[] =>
    eachDayOfInterval({
      start: new Date(`${start}T00:00:00`),
      end: new Date(new Date(`${start}T00:00:00`).getTime() + (count - 1) * 86_400_000),
    }).map((d) => ({
      date: format(d, "yyyy-MM-dd"),
      investedCapital: 0,
      stockHoldings: 0,
      cashBalance: 0,
      totalDepotValue: 0,
      dividendAccumulated: 0,
    }));

  it("keeps every day up to MAX_DAILY_DAYS, so 1Y in a leap year stays daily", () => {
    const points = series("2024-01-01", MAX_DAILY_DAYS);
    expect(thinTimeline(points, [])).toBe(points);
  });

  it("thins from one day more", () => {
    expect(thinTimeline(series("2024-01-01", MAX_DAILY_DAYS + 1), []).length).toBeLessThan(70);
  });

  it("keeps one day per week of a longer range, plus first and last day", () => {
    const points = series("2024-01-01", 731); // Monday 2024-01-01 to Wednesday 2025-12-31
    const thinned = thinTimeline(points, []);
    expect(thinned[0].date).toBe("2024-01-01");
    expect(thinned[1].date).toBe("2024-01-07"); // Sunday
    expect(thinned.at(-1)?.date).toBe("2025-12-31");
    expect(thinned.length).toBeLessThan(110);
  });

  it("keeps the days with transactions", () => {
    const points = series("2024-01-01", 731);
    const thinned = thinTimeline(points, [{ date: new Date(2024, 2, 13, 15, 30) }]);
    expect(thinned.map((p) => p.date)).toContain("2024-03-13");
  });
});
