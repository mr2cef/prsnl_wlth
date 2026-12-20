import { format } from "date-fns";

import { Prisma } from "@/generated/prisma/client";
import { type ChartPoint } from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";

/** A stored day of the performance timeline with the basis it was computed on. */
export type StoredPoint = ChartPoint & { basis: string };

/** Stored days of a depot in date order. */
export async function readSnapshots(depotId: string): Promise<StoredPoint[]> {
  const rows = await prisma.depotSnapshot.findMany({
    where: { depotId },
    orderBy: { date: "asc" },
  });
  return rows.map((r) => ({
    date: r.date,
    basis: r.basis,
    investedCapital: r.investedCapital.toNumber(),
    stockHoldings: r.stockHoldings.toNumber(),
    cashBalance: r.cashBalance.toNumber(),
    totalDepotValue: r.totalDepotValue.toNumber(),
    dividendAccumulated: r.dividendAccumulated.toNumber(),
    ...(r.atCost && { atCost: r.atCost.split(",") }),
  }));
}

/** Replaces the stored days from `fromDay` on with the given points. */
export async function saveSnapshots(
  depotId: string,
  fromDay: string,
  points: ChartPoint[],
  basisOn: (day: string) => string,
): Promise<void> {
  const decimal = (value: number) => new Prisma.Decimal(value);
  await prisma.$transaction([
    prisma.depotSnapshot.deleteMany({ where: { depotId, date: { gte: fromDay } } }),
    prisma.depotSnapshot.createMany({
      data: points.map((p) => ({
        depotId,
        date: p.date,
        basis: basisOn(p.date),
        investedCapital: decimal(p.investedCapital),
        stockHoldings: decimal(p.stockHoldings),
        cashBalance: decimal(p.cashBalance),
        totalDepotValue: decimal(p.totalDepotValue),
        dividendAccumulated: decimal(p.dividendAccumulated),
        atCost: p.atCost?.join(",") ?? null,
      })),
    }),
  ]);
}

/**
 * Drops the stored days from `from` on of the depots matched by `depot`. Called where
 * closes or FX rates of past days arrive after a timeline was stored.
 */
export async function discardSnapshots(depot: Prisma.DepotWhereInput, from: Date): Promise<void> {
  await prisma.depotSnapshot.deleteMany({
    where: { depot, date: { gte: format(from, "yyyy-MM-dd") } },
  });
}
