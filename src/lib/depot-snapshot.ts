import { format } from "date-fns";

import { type Prisma } from "@/generated/prisma/client";
import { type BasisStep, type ChartPoint } from "@/lib/performance-timeline";
import { prisma } from "@/lib/prisma";

/** The stored timeline of a depot with the basis it was computed on. */
interface StoredTimeline {
  points: ChartPoint[];
  basis: BasisStep[];
  /** Days from here on are outdated by later closes or FX rates. */
  staleFrom: string | null;
}

/**
 * The stored timeline of a depot. One row with JSON: a few thousand points are read and
 * written in milliseconds, a row per day with Decimal columns took hundreds.
 */
export async function readSnapshot(depotId: string): Promise<StoredTimeline | null> {
  const row = await prisma.depotSnapshot.findUnique({ where: { depotId } });
  if (!row) return null;
  return {
    points: JSON.parse(row.points) as ChartPoint[],
    basis: JSON.parse(row.basis) as BasisStep[],
    staleFrom: row.staleFrom,
  };
}

/** Replaces the stored timeline of a depot. */
export async function saveSnapshot(
  depotId: string,
  points: ChartPoint[],
  basis: BasisStep[],
): Promise<void> {
  const data = { points: JSON.stringify(points), basis: JSON.stringify(basis), staleFrom: null };
  await prisma.depotSnapshot.upsert({
    where: { depotId },
    create: { depotId, ...data },
    update: data,
  });
}

/**
 * Marks the stored days from `from` on as outdated for the depots matched by `depot`.
 * Called where closes or FX rates of past days arrive after a timeline was stored.
 */
export async function discardSnapshots(depot: Prisma.DepotWhereInput, from: Date): Promise<void> {
  const day = format(from, "yyyy-MM-dd");
  await prisma.depotSnapshot.updateMany({
    where: { depot, OR: [{ staleFrom: null }, { staleFrom: { gt: day } }] },
    data: { staleFrom: day },
  });
}
