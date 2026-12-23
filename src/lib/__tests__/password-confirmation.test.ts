import { describe, expect, it } from "vitest";

import { confirmSession, isSessionConfirmed } from "../password-confirmation";

describe("isSessionConfirmed", () => {
  it("holds for ten minutes and only for the session that was confirmed", () => {
    const now = Date.now();
    confirmSession("a", now);
    expect(isSessionConfirmed("a", now + 9 * 60_000)).toBe(true);
    expect(isSessionConfirmed("a", now + 10 * 60_000)).toBe(false);
    expect(isSessionConfirmed("b", now)).toBe(false);
  });
});
