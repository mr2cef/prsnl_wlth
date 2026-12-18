import { describe, expect, it } from "vitest";

import { toMajorUnit } from "../minor-unit";

describe("toMajorUnit", () => {
  it("converts pence to pounds", () => {
    expect(toMajorUnit(8512, "GBp")).toEqual({ price: 85.12, currency: "GBP" });
  });

  it("keeps the major unit and a missing price", () => {
    expect(toMajorUnit(100, "USD")).toEqual({ price: 100, currency: "USD" });
    expect(toMajorUnit(null, "GBp")).toEqual({ price: null, currency: "GBP" });
    expect(toMajorUnit(5, null)).toEqual({ price: 5, currency: null });
  });
});
