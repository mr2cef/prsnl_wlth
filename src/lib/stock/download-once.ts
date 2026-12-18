/** A range Yahoo answered is not asked again for this long, even if days stay missing. */
export const RETRY_AFTER_MS = 60 * 60 * 1000;
const answered = new Map<string, number>();
const running = new Map<string, Promise<void>>();

/**
 * Runs `download` for `key` (series and range) unless Yahoo answered the same key within
 * RETRY_AFTER_MS; concurrent callers share one running download. Without it, days
 * Yahoo has no data for (before a listing or a pair's history, a long gap) would cause
 * a full download on every request. A failed download is not remembered, so the next request
 * tries again. Rejects with the download's error.
 */
export function downloadOnce(
  key: string,
  download: () => Promise<void>,
  now = Date.now(),
): Promise<void> {
  for (const [k, at] of answered) if (now - at >= RETRY_AFTER_MS) answered.delete(k);
  if (answered.has(key)) return Promise.resolve();
  const pending = running.get(key);
  if (pending) return pending;
  const started = download()
    .then(() => void answered.set(key, now))
    .finally(() => running.delete(key));
  running.set(key, started);
  return started;
}
