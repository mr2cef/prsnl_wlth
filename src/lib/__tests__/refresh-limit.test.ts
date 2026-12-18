import { describe, expect, it } from "vitest";

import { claimRefresh, MANUAL_REFRESH_INTERVAL_MS, releaseRefresh } from "../refresh-limit";

describe("claimRefresh", () => {
  const t0 = Date.UTC(2026, 11, 7, 12);

  it("grants the first refresh and refuses another within the interval", () => {
    expect(claimRefresh("user-a", t0)).toBe(0);
    expect(claimRefresh("user-a", t0 + 60_000)).toBe(MANUAL_REFRESH_INTERVAL_MS - 60_000);
  });

  it("grants again once the interval has passed", () => {
    expect(claimRefresh("user-b", t0)).toBe(0);
    expect(claimRefresh("user-b", t0 + MANUAL_REFRESH_INTERVAL_MS)).toBe(0);
  });

  it("limits each user on its own", () => {
    expect(claimRefresh("user-c", t0)).toBe(0);
    expect(claimRefresh("user-d", t0)).toBe(0);
  });

  it("allows a retry at once after a failed refresh is released", () => {
    expect(claimRefresh("user-e", t0)).toBe(0);
    releaseRefresh("user-e");
    expect(claimRefresh("user-e", t0 + 1000)).toBe(0);
  });
});
