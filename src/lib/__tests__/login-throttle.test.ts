import { describe, expect, it } from "vitest";

import {
  LOGIN_LOCK_MS,
  MAX_FAILED_LOGINS,
  clearFailedLogins,
  loginLockedFor,
  recordFailedLogin,
} from "../login-throttle";

function fail(email: string, times: number, now: number) {
  for (let i = 0; i < times; i++) recordFailedLogin(email, now);
}

describe("login throttle", () => {
  it("locks an address after the maximum number of failures, case-insensitively", () => {
    const now = 1_000;
    fail("a@x.test", MAX_FAILED_LOGINS - 1, now);
    expect(loginLockedFor("a@x.test", now)).toBe(0);

    recordFailedLogin("A@X.test", now);
    expect(loginLockedFor("a@x.test", now)).toBe(LOGIN_LOCK_MS);
    expect(loginLockedFor("b@x.test", now)).toBe(0);
  });

  it("lifts the lock after the lock time", () => {
    const now = 2_000;
    fail("c@x.test", MAX_FAILED_LOGINS, now);
    expect(loginLockedFor("c@x.test", now + LOGIN_LOCK_MS - 1)).toBe(1);

    const later = now + LOGIN_LOCK_MS;
    expect(loginLockedFor("c@x.test", later)).toBe(0);
    // A fresh window starts with the next failure
    recordFailedLogin("c@x.test", later);
    expect(loginLockedFor("c@x.test", later)).toBe(0);
  });

  it("forgets failures outside the counting window", () => {
    const now = 3_000;
    fail("d@x.test", MAX_FAILED_LOGINS - 1, now);
    recordFailedLogin("d@x.test", now + LOGIN_LOCK_MS);
    expect(loginLockedFor("d@x.test", now + LOGIN_LOCK_MS)).toBe(0);
  });

  it("clears the count on success", () => {
    const now = 4_000;
    fail("e@x.test", MAX_FAILED_LOGINS - 1, now);
    clearFailedLogins("e@x.test");
    recordFailedLogin("e@x.test", now);
    expect(loginLockedFor("e@x.test", now)).toBe(0);
  });
});
