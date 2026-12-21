import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, createNonce } from "../csp";

function directive(csp: string, name: string): string | undefined {
  return csp
    .split("; ")
    .find((d) => d.startsWith(`${name} `))
    ?.slice(name.length + 1);
}

describe("contentSecurityPolicy", () => {
  it("allows scripts only with the nonce in production", () => {
    const csp = contentSecurityPolicy("abc", false);
    expect(directive(csp, "script-src")).toBe("'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(directive(csp, "connect-src")).toBe("'self'");
  });

  it("forbids framing, plugins and foreign form targets", () => {
    const csp = contentSecurityPolicy("abc", false);
    expect(directive(csp, "frame-ancestors")).toBe("'none'");
    expect(directive(csp, "object-src")).toBe("'none'");
    expect(directive(csp, "form-action")).toBe("'self'");
  });

  it("adds eval and the HMR socket in development only", () => {
    const csp = contentSecurityPolicy("abc", true);
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
    expect(directive(csp, "connect-src")).toBe("'self' ws: wss:");
  });
});

describe("createNonce", () => {
  it("returns a different 128-bit base64 value each time", () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});
