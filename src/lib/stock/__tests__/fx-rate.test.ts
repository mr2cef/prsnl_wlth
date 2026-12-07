import { Decimal } from "@prisma/client/runtime/client";
import { after } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prisma } from "@/lib/prisma";
import { getCachedFxRate, getOldestFxTimestamp } from "@/lib/stock/fx-rate";

// Hoisted above the imports by Vitest
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { fxRateCache: { findUnique: vi.fn(), findFirst: vi.fn() } },
}));

const findUnique = vi.mocked(prisma.fxRateCache.findUnique);
const NOW = new Date("2026-12-07T12:00:00Z").getTime();
const HOUR = 60 * 60 * 1000;

beforeEach(() => {
  vi.clearAllMocks();
  vi.setSystemTime(NOW);
});

describe("getCachedFxRate", () => {
  it("is 1 for the same currency without a query", async () => {
    expect(await getCachedFxRate("EUR", "EUR")).toBe(1);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("returns a fresh cached rate without a refresh", async () => {
    findUnique.mockResolvedValue({
      rate: new Decimal("0.92"),
      fetchedAt: new Date(NOW - 2 * HOUR),
    } as never);
    expect(await getCachedFxRate("USD", "EUR")).toBe(0.92);
    expect(after).not.toHaveBeenCalled();
  });

  it("returns a stale rate at once and refreshes after the response", async () => {
    findUnique.mockResolvedValue({
      rate: new Decimal("0.9"),
      fetchedAt: new Date(NOW - 25 * HOUR),
    } as never);
    expect(await getCachedFxRate("USD", "EUR")).toBe(0.9);
    expect(after).toHaveBeenCalledOnce();
  });

  it("is null for a pair never cached, and schedules a fetch", async () => {
    findUnique.mockResolvedValue(null);
    expect(await getCachedFxRate("NOK", "EUR")).toBeNull();
    expect(after).toHaveBeenCalledOnce();
  });
});

describe("getOldestFxTimestamp", () => {
  it("is null without pairs, without a query", async () => {
    expect(await getOldestFxTimestamp([])).toBeNull();
    expect(prisma.fxRateCache.findFirst).not.toHaveBeenCalled();
  });
});
