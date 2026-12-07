import { describe, expect, it } from "vitest";

import { groupBy } from "../utils";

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
