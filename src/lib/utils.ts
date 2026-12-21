import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Items grouped by key, in first-seen order. Map.groupBy needs Node 21; we support 20. */
export function groupBy<T, K>(items: Iterable<T>, key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

/** A copy of the set with `item` added, or removed if it was there. */
export function toggled<T>(set: Set<T>, item: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
}

/**
 * The running or recently finished promise for `key`, else a new one from `start`.
 * A result is reused for `keepMs` after it settled; a failure is dropped at once, so the
 * next call tries again.
 */
export function reusePromise<T>(
  cache: Map<string, Promise<T>>,
  key: string,
  keepMs: number,
  start: () => Promise<T>,
): Promise<T> {
  const known = cache.get(key);
  if (known) return known;
  const promise = start();
  // A newer promise under the same key stays
  const forget = () => {
    if (cache.get(key) === promise) cache.delete(key);
  };
  promise.then(() => setTimeout(forget, keepMs).unref?.(), forget);
  cache.set(key, promise);
  return promise;
}
