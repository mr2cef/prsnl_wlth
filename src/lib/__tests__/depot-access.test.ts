import { describe, expect, it } from "vitest";

import { depotAccessWhere } from "../depot-access";

describe("depotAccessWhere", () => {
  it("owner: only the owner", () => {
    expect(depotAccessWhere("u1", "owner")).toEqual({ ownerId: "u1" });
  });

  it("write: owner or write share, never public", () => {
    expect(depotAccessWhere("u1", "write")).toEqual({
      OR: [{ ownerId: "u1" }, { shares: { some: { userId: "u1", accessLevel: "write" } } }],
    });
  });

  it("read: owner, public, or any share", () => {
    expect(depotAccessWhere("u1", "read")).toEqual({
      OR: [{ ownerId: "u1" }, { isPublic: true }, { shares: { some: { userId: "u1" } } }],
    });
  });
});
