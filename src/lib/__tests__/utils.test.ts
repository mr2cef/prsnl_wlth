import { describe, expect, it } from "vitest";

import { groupBy, toggled } from "../utils";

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
