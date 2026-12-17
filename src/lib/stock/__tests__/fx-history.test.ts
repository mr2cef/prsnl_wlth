import { describe, expect, it } from "vitest";

import { claimDownload, rateOnOrBefore, RETRY_AFTER_MS, tradingDay } from "../fx-history";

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

describe("claimDownload", () => {
  it("allows a range once per retry interval", () => {
    const t = 1_000_000;
    expect(claimDownload("USDEUR:a", t)).toBe(true);
    expect(claimDownload("USDEUR:a", t + 1000)).toBe(false);
    expect(claimDownload("USDEUR:b", t + 1000)).toBe(true);
    expect(claimDownload("USDEUR:a", t + RETRY_AFTER_MS)).toBe(true);
  });
});
