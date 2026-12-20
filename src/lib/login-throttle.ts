/**
 * Locks sign-ins for one email from one IP after repeated failures. better-auth only limits
 * per IP and path (3 attempts per 10 s), so without this a single IP could keep guessing one
 * account for good. Keyed by email and IP, so an attacker cannot lock the real user out.
 * Unknown addresses are counted like known ones, so a lock reveals nothing.
 */
export const MAX_LOGIN_ATTEMPTS = 10;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;
// Bounds memory under a flood of made-up addresses; when full, new keys wait for the prune
const MAX_ENTRIES = 10_000;
// Longest valid email address; longer ones fail validation in better-auth anyway
const MAX_EMAIL_LENGTH = 254;

interface Attempts {
  count: number;
  /** End of the counting window, which is also the end of a lock. */
  until: number;
}

// Per process: a restart lifts all locks, which is acceptable for one small instance
const attempts = new Map<string, Attempts>();

/** The throttle key of a sign-in, or null for an address that cannot sign in at all. */
export function loginThrottleKey(email: string, ip: string | null): string | null {
  const normalized = email.trim().toLowerCase();
  if (normalized.length > MAX_EMAIL_LENGTH) return null;
  return `${normalized}|${ip ?? "unknown"}`;
}

/**
 * Reserves a sign-in attempt before the password is checked, so parallel requests cannot
 * slip past the limit. Returns 0 when the attempt may go ahead, otherwise the milliseconds
 * until the lock ends.
 */
export function claimLoginAttempt(key: string, now = Date.now()): number {
  const entry = attempts.get(key);
  if (entry && entry.until > now) {
    if (entry.count >= MAX_LOGIN_ATTEMPTS) return entry.until - now;
    entry.count += 1;
    return 0;
  }

  if (attempts.size >= MAX_ENTRIES) {
    for (const [k, e] of attempts) if (e.until <= now) attempts.delete(k);
    if (attempts.size >= MAX_ENTRIES) return LOGIN_LOCK_MS;
  }
  attempts.set(key, { count: 1, until: now + LOGIN_LOCK_MS });
  return 0;
}

/** A successful sign-in clears the attempts of its key. */
export function clearLoginAttempts(key: string): void {
  attempts.delete(key);
}
