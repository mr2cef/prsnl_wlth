import { describe, expect, it } from "vitest";

import { downloadOnce, RETRY_AFTER_MS } from "../download-once";
import { dateBounds, rateOnOrBefore, tradingDay } from "../fx-history";

const day = (iso: string) => new Date(iso + "T00:00:00.000Z");
const series = new Map([
  ["2026-03-06", 0.92], // Friday
  ["2026-03-09", 0.93], // Monday
]);

describe("rateOnOrBefore", () => {
  it("takes the rate of the day", () => {
    expect(rateOnOrBefore(series, day("2026-03-09"))).toBe(0.93);
  });

  it("falls back to the last close over a weekend", () => {
    expect(rateOnOrBefore(series, day("2026-03-08"))).toBe(0.92);
  });

  it("is null when the last close is more than a week old", () => {
    expect(rateOnOrBefore(series, day("2026-03-20"))).toBeNull();
  });

  it("is null before the first close", () => {
    expect(rateOnOrBefore(series, day("2026-03-01"))).toBeNull();
  });
});

describe("tradingDay", () => {
  it("reads a summer bar starting 23:00 UTC as the next London day", () => {
    expect(tradingDay(new Date("2026-07-05T23:00:00Z"), "Europe/London")).toBe("2026-07-06");
  });

  it("reads a winter bar at midnight UTC as the same day", () => {
    expect(tradingDay(new Date("2026-01-05T00:00:00Z"), "Europe/London")).toBe("2026-01-05");
  });
});

describe("downloadOnce", () => {
  const T = 1_000_000;
  const counter = () => {
    const calls = { n: 0 };
    return {
      calls,
      ok: async () => void calls.n++,
      fail: async () => {
        calls.n++;
        throw new Error("down");
      },
    };
  };

  it("does not download a range again within the retry interval", async () => {
    const { calls, ok } = counter();
    await downloadOnce("a", ok, T);
    await downloadOnce("a", ok, T + 1000);
    expect(calls.n).toBe(1);
    await downloadOnce("a", ok, T + RETRY_AFTER_MS);
    expect(calls.n).toBe(2);
  });

  it("downloads another range", async () => {
    const { calls, ok } = counter();
    await downloadOnce("b1", ok, T);
    await downloadOnce("b2", ok, T);
    expect(calls.n).toBe(2);
  });

  it("tries again right after a failed download", async () => {
    const { calls, fail, ok } = counter();
    await expect(downloadOnce("c", fail, T)).rejects.toThrow("down");
    await downloadOnce("c", ok, T + 1000);
    expect(calls.n).toBe(2);
  });

  it("lets concurrent callers share one download", async () => {
    const { calls, ok } = counter();
    await Promise.all([downloadOnce("d", ok, T), downloadOnce("d", ok, T)]);
    expect(calls.n).toBe(1);
  });
});

describe("dateBounds", () => {
  it("finds the earliest and latest date in any order", () => {
    const d = (day: number) => new Date(Date.UTC(2026, 0, day));
    expect(dateBounds([d(5), d(1), d(9), d(3)])).toEqual({ start: d(1), end: d(9) });
  });

  it("handles more dates than fit into a spread", () => {
    const dates = Array.from({ length: 200_000 }, (_, i) => new Date(i * 1000));
    expect(dateBounds(dates)).toEqual({ start: new Date(0), end: new Date(199_999_000) });
  });
});
