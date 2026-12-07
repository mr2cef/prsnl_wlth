/**
 * How often a user may force a refresh of one depot. Yahoo quotes are delayed by up to
 * 15 minutes and fundamentals change at most daily, so more often only loads Yahoo.
 */
export const MANUAL_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

// Per process; a restart allows one extra refresh, which is harmless
const lastRefresh = new Map<string, number>();

/**
 * Claims a manual refresh for `key`. Returns null when granted, otherwise the time from
 * which the next one is allowed.
 */
export function claimRefresh(key: string, now = Date.now()): Date | null {
  const last = lastRefresh.get(key);
  if (last != null && now - last < MANUAL_REFRESH_INTERVAL_MS) {
    return new Date(last + MANUAL_REFRESH_INTERVAL_MS);
  }
  lastRefresh.set(key, now);
  return null;
}
