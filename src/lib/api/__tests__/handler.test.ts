import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { confirmSession } from "@/lib/password-confirmation";

import { conflict } from "../errors";
import { apiRoute } from "../handler";

const getSession = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: () => getSession() } } }));

const session = { id: "s1" };
const user = { id: "u1", name: "Test" };

function call(
  route: ReturnType<typeof apiRoute>,
  {
    body,
    params = {},
    url = "http://test/api/x",
    headers,
  }: { body?: string; params?: object; url?: string; headers?: Record<string, string> } = {},
) {
  const request = new NextRequest(url, { method: body ? "POST" : "GET", body, headers });
  return route(request, { params: Promise.resolve(params as Record<string, string>) });
}

beforeEach(() => {
  getSession.mockResolvedValue({ user, session });
});

describe("apiRoute", () => {
  it("returns 401 without a session and does not run the handler", async () => {
    getSession.mockResolvedValue(null);
    const handler = vi.fn();
    const res = await call(apiRoute({}, handler));
    expect(res.status).toBe(401);
    expect(handler).not.toHaveBeenCalled();
  });

  it("returns 403 for a temporary password and does not run the handler", async () => {
    getSession.mockResolvedValue({ user: { ...user, mustChangePassword: true } });
    const handler = vi.fn();
    const res = await call(apiRoute({}, handler));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Password change required" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("refuses changes from another origin, also from a sibling subdomain", async () => {
    const handler = vi.fn(async () => undefined);
    const status = async (origin?: string) =>
      (
        await call(apiRoute({}, handler), {
          body: "{}",
          headers: { host: "app.test", ...(origin && { origin }) },
        })
      ).status;
    expect(await status("https://evil.test")).toBe(403);
    expect(await status("https://other.app.test")).toBe(403);
    expect(await status("null")).toBe(403);
    expect(handler).not.toHaveBeenCalled();
    expect(await status("https://app.test")).toBe(204);
    expect(await status()).toBe(204);
  });

  it("accepts the public address when a proxy changes the host", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://depot.test");
    const headers = { host: "app:3000", origin: "https://depot.test" };
    const res = await call(
      apiRoute({}, async () => undefined),
      { body: "{}", headers },
    );
    vi.unstubAllEnvs();
    expect(res.status).toBe(204);
  });

  it("asks for the password again where a route needs it", async () => {
    const route = apiRoute({ confirmed: true }, async () => undefined);
    expect((await call(route)).status).toBe(403);
    confirmSession(session.id);
    expect((await call(route)).status).toBe(204);
  });

  it("passes user and parsed params, body and query to the handler", async () => {
    const route = apiRoute(
      {
        params: z.object({ id: z.string() }),
        body: z.object({ n: z.number() }),
        query: z.object({ q: z.string() }),
        status: 201,
      },
      async (ctx) => ({ user: ctx.user.id, id: ctx.params.id, n: ctx.body.n, q: ctx.query.q }),
    );
    const res = await call(route, {
      body: '{"n":1}',
      params: { id: "a" },
      url: "http://test/api/x?q=z",
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ user: "u1", id: "a", n: 1, q: "z" });
  });

  it("returns 400 with details for invalid input and for broken JSON", async () => {
    const route = apiRoute({ body: z.object({ n: z.number() }) }, async () => null);
    const invalid = await call(route, { body: '{"n":"x"}' });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ error: "Validation failed", details: {} });

    const broken = await call(route, { body: "{" });
    expect(await broken.json()).toEqual({ error: "Invalid JSON" });
  });

  it("returns 204 when the handler returns nothing", async () => {
    const res = await call(apiRoute({}, async () => undefined));
    expect(res.status).toBe(204);
  });

  it("serializes BigInt", async () => {
    const res = await call(apiRoute({}, async () => ({ big: BigInt(10) })));
    expect(await res.json()).toEqual({ big: "10" });
  });

  it("maps HttpError to its status and hides other errors", async () => {
    const known = await call(
      apiRoute({}, async () => {
        throw conflict("Already there");
      }),
    );
    expect(known.status).toBe(409);
    expect(await known.json()).toEqual({ error: "Already there" });

    vi.spyOn(console, "error").mockImplementation(() => {});
    const unknown = await call(
      apiRoute({}, async () => {
        throw new Error("db password leaked");
      }),
    );
    expect(unknown.status).toBe(500);
    expect(await unknown.json()).toEqual({ error: "Internal server error" });
  });
});
