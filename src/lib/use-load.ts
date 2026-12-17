import { useEffect, useEffectEvent, useState } from "react";

/** Pause in typing before a search request. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Loads data for `key` in a client component and again whenever `key` changes; `null` loads
 * nothing. An answer for an older key is dropped, so a slow response never replaces a newer
 * one. Answers are kept per key, so going back to a key does not load again; a failed key
 * does. `delayMs` waits for typing to pause.
 */
export function useLoad<T>(
  key: string | null,
  load: (key: string, signal: AbortSignal) => Promise<T>,
  delayMs = 0,
): { data?: T; error?: unknown; loading: boolean } {
  type Result = { data?: T; error?: unknown };
  const [results, setResults] = useState<Partial<Record<string, Result>>>({});
  const run = useEffectEvent(load);
  const loaded = useEffectEvent((k: string) => results[k] != null && !results[k].error);

  useEffect(() => {
    if (key == null || loaded(key)) return;
    const controller = new AbortController();
    const settle = (outcome: Result) => {
      if (!controller.signal.aborted) setResults((prev) => ({ ...prev, [key]: outcome }));
    };
    const timer = setTimeout(() => {
      run(key, controller.signal).then(
        (data) => settle({ data }),
        (error: unknown) => settle({ error }),
      );
    }, delayMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, delayMs]);

  // Loading follows from whether the current key has an answer yet
  const current = key == null ? undefined : results[key];
  return { data: current?.data, error: current?.error, loading: key != null && !current };
}
