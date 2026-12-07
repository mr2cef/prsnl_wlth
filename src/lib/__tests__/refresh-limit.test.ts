import { describe, expect, it } from "vitest";

import { claimRefresh, MANUAL_REFRESH_INTERVAL_MS } from "../refresh-limit";

describe("claimRefresh", () => {
  const t0 = Date.UTC(2026, 11, 7, 12);

  it("grants the first refresh and refuses another within the interval", () => {
    expect(claimRefresh("depot-a", t0)).toBeNull();
    expect(claimRefresh("depot-a", t0 + 60_000)).toEqual(new Date(t0 + MANUAL_REFRESH_INTERVAL_MS));
  });

  it("grants again once the interval has passed", () => {
    expect(claimRefresh("depot-b", t0)).toBeNull();
    expect(claimRefresh("depot-b", t0 + MANUAL_REFRESH_INTERVAL_MS)).toBeNull();
  });

  it("limits each depot on its own", () => {
    expect(claimRefresh("depot-c", t0)).toBeNull();
    expect(claimRefresh("depot-d", t0)).toBeNull();
  });
});
