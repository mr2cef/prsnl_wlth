import { beforeEach, describe, expect, it, vi } from "vitest";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { loadDividendRows } from "../dividends";
import { trade } from "./fixtures";

vi.mock("@/lib/prisma", () => ({
  prisma: { transaction: { findMany: vi.fn() }, dividend: { findMany: vi.fn() } },
}));
const transactions = prisma.transaction.findMany as unknown as ReturnType<typeof vi.fn>;
const dividends = prisma.dividend.findMany as unknown as ReturnType<typeof vi.fn>;

const DAY = 86_400_000;
const dividend = (ticker: string, amount: string, inDays: number) => ({
  ticker,
  amount: new Prisma.Decimal(amount),
  currency: "EUR",
  exDate: new Date(Date.now() + inDays * DAY),
  stock: { name: ticker },
});

describe("loadDividendRows", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("pays out for the open quantity and keeps fractions of a share", async () => {
    transactions.mockResolvedValue([
      trade("BUY", "SAP.DE", "2", 100),
      trade("SELL", "SAP.DE", "1.5", 110),
    ]);
    dividends.mockResolvedValue([dividend("SAP.DE", "2.35", 10)]);
    expect(await loadDividendRows("u")).toMatchObject([
      { sharesHeld: "0.5", amountPerShare: "2.35", estPayout: "1.18", isPast: false },
    ]);
  });

  it("asks only for stocks still held and marks past dates", async () => {
    transactions.mockResolvedValue([
      trade("BUY", "SAP.DE", 1, 100),
      trade("BUY", "OMV.VI", 3, 40),
      trade("SELL", "OMV.VI", 3, 45),
    ]);
    dividends.mockResolvedValue([dividend("SAP.DE", "1", -5)]);
    expect(await loadDividendRows("u")).toMatchObject([{ ticker: "SAP.DE", isPast: true }]);
    expect(dividends.mock.calls[0][0].where.ticker).toEqual({ in: ["SAP.DE"] });
  });
});
