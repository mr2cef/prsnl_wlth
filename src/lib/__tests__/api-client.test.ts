import { afterEach, describe, expect, it, vi } from "vitest";

import { api, ApiError, errorMessage, pollUntil } from "../api-client";

function mockFetch(status: number, body?: unknown) {
  const fetchMock = vi.fn(async () =>
    body === undefined
      ? new Response(null, { status })
      : new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("sends JSON to the right endpoint and returns the parsed body", async () => {
    const fetchMock = mockFetch(201, { id: "d1" });
    await expect(api.depots.create({ name: "A" })).resolves.toEqual({ id: "d1" });
    expect(fetchMock).toHaveBeenCalledWith("/api/depots", {
      method: "POST",
      signal: undefined,
      headers: { "Content-Type": "application/json" },
      body: '{"name":"A"}',
    });
  });

  it("encodes path segments and query parameters", async () => {
    const fetchMock = mockFetch(200, []);
    await api.users.search("a&b");
    await api.depots.performance("x/y", { from: "2026-01-01" });
    expect(fetchMock.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      "/api/users/search?q=a%26b",
      "/api/depots/x%2Fy/performance?from=2026-01-01",
    ]);
  });

  it("returns undefined for 204", async () => {
    mockFetch(204);
    await expect(api.depots.remove("d1")).resolves.toBeUndefined();
  });

  it("throws ApiError with the server message and status", async () => {
    mockFetch(409, { error: "Already in watchlist" });
    const error = await api.watchlist.add("AAPL").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, message: "Already in watchlist" });
  });

  it("throws a generic ApiError when the error body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 500 })),
    );
    await expect(api.stocks.get("AAPL")).rejects.toMatchObject({
      status: 500,
      message: "Request failed (500)",
    });
  });
});

describe("errors", () => {
  it("turns a network failure into an ApiError with a readable message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const error = await api.shares.remove("d1", "u1").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 0 });
    expect(errorMessage(error, "Failed to load")).toMatch(/^Network error/);
  });

  it("uses the fallback for errors that are not from the API", () => {
    expect(errorMessage(new TypeError("x is undefined"), "Failed to save")).toBe("Failed to save");
  });
});

describe("pollUntil", () => {
  it("resolves with the first value that is done, retrying after errors", async () => {
    const fn = vi
      .fn<() => Promise<number>>()
      .mockRejectedValueOnce(new Error("not yet"))
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);
    await expect(pollUntil(fn, (v) => v === 2, { intervalMs: 0 })).resolves.toBe(2);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("gives up after the given attempts", async () => {
    const fn = vi.fn(async () => 0);
    await expect(pollUntil(fn, () => false, { intervalMs: 0, attempts: 3 })).resolves.toBeNull();
    expect(fn).toHaveBeenCalledTimes(3);
  });
});
