import { useEffect, useEffectEvent, useState } from "react";

/** Pause in typing before a search request. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Loads data for `key` in a client component and again whenever `key` changes; `null` loads
 * nothing. An answer for an older key is dropped, so a slow response never replaces a newer
 * one. `delayMs` waits for typing to pause.
 */
export function useLoad<T>(
  key: string | null,
  load: (key: string, signal: AbortSignal) => Promise<T>,
  delayMs = 0,
): { data?: T; error?: unknown; loading: boolean } {
  const [result, setResult] = useState<{ key: string; data?: T; error?: unknown }>();
  const run = useEffectEvent(load);

  useEffect(() => {
    if (key == null) return;
    const controller = new AbortController();
    const settle = (outcome: { data?: T; error?: unknown }) => {
      if (!controller.signal.aborted) setResult({ key, ...outcome });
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

  // Loading and the result follow from whether the result belongs to the current key
  const current = key != null && result?.key === key ? result : undefined;
  return { data: current?.data, error: current?.error, loading: key != null && !current };
}
