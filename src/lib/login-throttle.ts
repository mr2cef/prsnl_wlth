/**
 * Locks an email address after repeated failed sign-ins. better-auth only limits per IP
 * (3 attempts per 10 s), which an attacker with many addresses gets around.
 * Unknown addresses are counted like known ones, so a lock reveals nothing.
 */
export const MAX_FAILED_LOGINS = 10;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

interface Failures {
  count: number;
  /** End of the counting window; while locked, end of the lock. */
  until: number;
}

// Per process: a restart lifts all locks, which is acceptable for one small instance
const failures = new Map<string, Failures>();

/** Milliseconds until `email` may try again, 0 when it is not locked. */
export function loginLockedFor(email: string, now = Date.now()): number {
  const entry = failures.get(email.toLowerCase());
  if (!entry || entry.count < MAX_FAILED_LOGINS) return 0;
  return Math.max(0, entry.until - now);
}

/** Counts a failed sign-in; the last allowed failure starts the lock. */
export function recordFailedLogin(email: string, now = Date.now()): void {
  for (const [key, entry] of failures) if (entry.until <= now) failures.delete(key);
  const key = email.toLowerCase();
  const entry = failures.get(key) ?? { count: 0, until: now + LOGIN_LOCK_MS };
  entry.count += 1;
  if (entry.count === MAX_FAILED_LOGINS) entry.until = now + LOGIN_LOCK_MS;
  failures.set(key, entry);
}

/** A successful sign-in clears the count. */
export function clearFailedLogins(email: string): void {
  failures.delete(email.toLowerCase());
}
