import { describe, expect, it } from "vitest";

import { nextBackupAt } from "../schedule";

const next = (from: string, days: number, hour: number) =>
  nextBackupAt(new Date(from), days, hour).toISOString();

describe("nextBackupAt", () => {
  it("counts days at the hour in Berlin", () => {
    expect(next("2026-12-24T02:00:05Z", 1, 3)).toBe("2026-12-25T02:00:00.000Z");
    expect(next("2026-12-24T02:00:05Z", 7, 3)).toBe("2026-12-31T02:00:00.000Z");
  });

  it("takes today if the hour is still to come", () => {
    expect(next("2026-12-24T12:00:00Z", 1, 20)).toBe("2026-12-24T19:00:00.000Z");
  });

  it("keeps the hour when the clocks change", () => {
    expect(next("2027-03-27T02:00:05Z", 1, 4)).toBe("2027-03-27T03:00:00.000Z");
    expect(next("2027-03-27T04:00:00Z", 1, 4)).toBe("2027-03-28T02:00:00.000Z");
  });
});
