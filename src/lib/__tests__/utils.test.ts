import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { groupBy, reusePromise, toggled } from "../utils";

describe("groupBy", () => {
  it("groups items by key in first-seen order", () => {
    const groups = groupBy(["apple", "avocado", "banana", "cherry", "blueberry"], (s) => s[0]);
    expect([...groups]).toEqual([
      ["a", ["apple", "avocado"]],
      ["b", ["banana", "blueberry"]],
      ["c", ["cherry"]],
    ]);
  });
});

describe("toggled", () => {
  it("adds a missing item and removes a present one, without changing the input", () => {
    const set = new Set(["a"]);
    expect([...toggled(set, "b")]).toEqual(["a", "b"]);
    expect([...toggled(set, "a")]).toEqual([]);
    expect([...set]).toEqual(["a"]);
  });
});

describe("reusePromise", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const counter = () => {
    let calls = 0;
    return {
      calls: () => calls,
      ok: () => Promise.resolve(++calls),
      fail: () => {
        calls++;
        return Promise.reject(new Error("down"));
      },
    };
  };

  it("shares a running and a recently finished promise", async () => {
    const cache = new Map<string, Promise<number>>();
    const c = counter();
    const a = reusePromise(cache, "k", 1000, c.ok);
    expect(reusePromise(cache, "k", 1000, c.ok)).toBe(a);
    await a;
    await vi.advanceTimersByTimeAsync(999);
    expect(reusePromise(cache, "k", 1000, c.ok)).toBe(a);
    expect(c.calls()).toBe(1);
  });

  it("starts again after keepMs", async () => {
    const cache = new Map<string, Promise<number>>();
    const c = counter();
    await reusePromise(cache, "k", 1000, c.ok);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await reusePromise(cache, "k", 1000, c.ok)).toBe(2);
  });

  it("does not keep a failure", async () => {
    const cache = new Map<string, Promise<number>>();
    const c = counter();
    await expect(reusePromise(cache, "k", 1000, c.fail)).rejects.toThrow("down");
    expect(await reusePromise(cache, "k", 1000, c.ok)).toBe(2);
  });

  it("keeps a newer promise when an older one expires", async () => {
    const cache = new Map<string, Promise<number>>();
    const c = counter();
    await reusePromise(cache, "k", 1000, c.ok);
    cache.delete("k");
    const newer = reusePromise(cache, "k", 5000, c.ok);
    await vi.advanceTimersByTimeAsync(1000);
    expect(cache.get("k")).toBe(newer);
  });
});
