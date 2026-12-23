import { describe, expect, it } from "vitest";

import {
  allowedWithTemporaryPassword,
  changedPasswordUserId,
  isAdminEndpoint,
  signInEmail,
  signInSucceeded,
} from "../auth-hooks";

describe("allowedWithTemporaryPassword", () => {
  it("allows only what the password change needs", () => {
    expect(allowedWithTemporaryPassword("/change-password")).toBe(true);
    expect(allowedWithTemporaryPassword("/get-session")).toBe(true);
    expect(allowedWithTemporaryPassword("/admin/impersonate-user")).toBe(false);
    expect(allowedWithTemporaryPassword("/admin/set-user-password")).toBe(false);
    expect(allowedWithTemporaryPassword("/update-user")).toBe(false);
  });
});

describe("isAdminEndpoint", () => {
  it("covers the admin plugin only", () => {
    expect(isAdminEndpoint("/admin/set-user-password")).toBe(true);
    expect(isAdminEndpoint("/change-password")).toBe(false);
  });
});

describe("signInEmail", () => {
  it("returns the email of a password sign-in only", () => {
    expect(signInEmail("/sign-in/email", { email: "a@x.test", password: "p" })).toBe("a@x.test");
    expect(signInEmail("/sign-in/email", { email: 1 })).toBeNull();
    expect(signInEmail("/sign-in/email", undefined)).toBeNull();
    expect(signInEmail("/change-password", { email: "a@x.test" })).toBeNull();
  });
});

describe("signInSucceeded", () => {
  it("is true for a response with a user and false for an APIError", () => {
    expect(signInSucceeded({ redirect: false, token: "t", user: { id: "u1" } })).toBe(true);
    const error = Object.assign(new Error("Invalid email or password"), { status: "UNAUTHORIZED" });
    expect(signInSucceeded(error)).toBe(false);
  });
});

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
