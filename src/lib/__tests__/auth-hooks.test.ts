import { describe, expect, it } from "vitest";

import { changedPasswordUserId } from "../auth-hooks";

describe("changedPasswordUserId", () => {
  it("returns the user of a successful password change", () => {
    expect(changedPasswordUserId("/change-password", { token: null, user: { id: "u1" } })).toBe(
      "u1",
    );
  });

  it("keeps the flag when the change failed", () => {
    // better-auth passes the APIError of a wrong current password to the hook
    const error = Object.assign(new Error("Invalid password"), { status: "BAD_REQUEST" });
    expect(changedPasswordUserId("/change-password", error)).toBeNull();
  });

  it("ignores other auth requests and unexpected responses", () => {
    expect(changedPasswordUserId("/sign-in/email", { user: { id: "u1" } })).toBeNull();
    expect(changedPasswordUserId("/change-password", { user: null })).toBeNull();
    expect(changedPasswordUserId("/change-password", { user: { id: 1 } })).toBeNull();
    expect(changedPasswordUserId("/change-password", undefined)).toBeNull();
  });
});
