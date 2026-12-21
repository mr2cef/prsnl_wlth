/**
 * How often a user may force a refresh. Yahoo quotes are delayed by up to 15 minutes
 * and fundamentals change at most daily, so more often only loads Yahoo.
 */
export const MANUAL_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

// Per process; a restart allows one extra refresh, which is harmless
const lastRefresh = new Map<string, number>();

/**
 * Claims a manual refresh for `key` (the user, prefixed per kind of refresh). Returns 0 when granted, otherwise the
 * milliseconds until the next one is allowed.
 */
export function claimRefresh(key: string, now = Date.now()): number {
  const last = lastRefresh.get(key);
  if (last != null && now - last < MANUAL_REFRESH_INTERVAL_MS) {
    return last + MANUAL_REFRESH_INTERVAL_MS - now;
  }
  lastRefresh.set(key, now);
  return 0;
}

/** Gives a claim back when the refresh failed, so the user can retry at once. */
export function releaseRefresh(key: string): void {
  lastRefresh.delete(key);
}
