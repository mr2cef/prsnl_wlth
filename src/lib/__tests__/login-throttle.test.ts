import { describe, expect, it } from "vitest";

import {
  LOGIN_LOCK_MS,
  MAX_LOGIN_ATTEMPTS,
  claimLoginAttempt,
  clearLoginAttempts,
  loginThrottleKey,
} from "../login-throttle";

function claim(key: string, times: number, now: number) {
  for (let i = 0; i < times; i++) expect(claimLoginAttempt(key, now)).toBe(0);
}

describe("loginThrottleKey", () => {
  it("combines the normalized email with the IP", () => {
    expect(loginThrottleKey(" A@X.test ", "1.2.3.4")).toBe("a@x.test|1.2.3.4");
    expect(loginThrottleKey("a@x.test", null)).toBe("a@x.test|unknown");
  });

  it("skips addresses too long to be valid", () => {
    expect(loginThrottleKey(`${"a".repeat(250)}@x.test`, "1.2.3.4")).toBeNull();
  });
});

describe("claimLoginAttempt", () => {
  it("refuses attempts beyond the maximum until the window ends", () => {
    const now = 1_000;
    claim("a|ip", MAX_LOGIN_ATTEMPTS, now);
    expect(claimLoginAttempt("a|ip", now + 1)).toBe(LOGIN_LOCK_MS - 1);
    // Another IP for the same address is not locked
    expect(claimLoginAttempt("a|other", now + 1)).toBe(0);

    expect(claimLoginAttempt("a|ip", now + LOGIN_LOCK_MS)).toBe(0);
  });

  it("counts each claim, so parallel attempts cannot exceed the limit", () => {
    const now = 2_000;
    const results = Array.from({ length: MAX_LOGIN_ATTEMPTS + 5 }, () =>
      claimLoginAttempt("b|ip", now),
    );
    expect(results.filter((ms) => ms === 0)).toHaveLength(MAX_LOGIN_ATTEMPTS);
  });

  it("starts over after a successful sign-in", () => {
    const now = 3_000;
    claim("c|ip", MAX_LOGIN_ATTEMPTS, now);
    clearLoginAttempts("c|ip");
    expect(claimLoginAttempt("c|ip", now)).toBe(0);
  });

  it("prunes expired keys when full and refuses new keys while it stays full", () => {
    const now = 4_000;
    for (let i = 0; i < 10_000; i++) claimLoginAttempt(`flood${i}|ip`, now);
    expect(claimLoginAttempt("new|ip", now)).toBe(LOGIN_LOCK_MS);
    // Known keys keep counting
    expect(claimLoginAttempt("flood0|ip", now)).toBe(0);
    // Once the flood has expired, there is room again
    expect(claimLoginAttempt("new|ip", now + LOGIN_LOCK_MS)).toBe(0);
  });
});
