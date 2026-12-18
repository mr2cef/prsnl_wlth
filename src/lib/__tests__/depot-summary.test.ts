import { describe, expect, it } from "vitest";

import { Prisma } from "@/generated/prisma/client";

import { summarizeByCurrency } from "../depot-summary";

const depot = (
  name: string,
  currency: string,
  value: number,
  invested: number,
  excludedTickers: string[] = [],
) => ({
  name,
  currency,
  valuation: {
    totalValue: new Prisma.Decimal(value),
    invested: new Prisma.Decimal(invested),
    excludedTickers,
  },
});

describe("summarizeByCurrency", () => {
  it("adds up depots per currency, never across currencies", () => {
    const groups = summarizeByCurrency([
      depot("A", "EUR", 1200, 1000),
      depot("B", "USD", 500, 500),
      depot("C", "EUR", 800, 1000),
    ]);
    expect(groups.map((g) => g.summary)).toEqual([
      {
        currency: "EUR",
        totalMarketValue: 2000,
        totalInvested: 2000,
        pnl: 0,
        pnlPct: 0,
        excluded: [],
      },
      {
        currency: "USD",
        totalMarketValue: 500,
        totalInvested: 500,
        pnl: 0,
        pnlPct: 0,
        excluded: [],
      },
    ]);
    expect(groups[0].allocation).toEqual([
      { name: "A", value: 1200 },
      { name: "C", value: 800 },
    ]);
  });

  it("keeps the partial value, names what it leaves out and has no P&L", () => {
    const [group] = summarizeByCurrency([
      depot("A", "EUR", 1200, 1000, ["AAPL"]),
      depot("B", "EUR", 100, 500, ["AAPL", "MSFT"]),
    ]);
    expect(group.summary).toMatchObject({
      pnl: null,
      pnlPct: null,
      totalMarketValue: 1300,
      excluded: ["AAPL", "MSFT"],
    });
  });
});
