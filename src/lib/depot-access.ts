import { type Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * - `read`:  owner, public depot, or shared with the user (read or write)
 * - `write`: owner, or shared with write access
 * - `owner`: owner only (settings, sharing, deletion)
 */
export type DepotAccess = "read" | "write" | "owner";

/** Prisma filter for depots the user may access at the given level. Usable in nested `depot: {...}` filters. */
export function depotAccessWhere(userId: string, access: DepotAccess): Prisma.DepotWhereInput {
  switch (access) {
    case "owner":
      return { ownerId: userId };
    case "write":
      return { OR: [{ ownerId: userId }, { shares: { some: { userId, accessLevel: "write" } } }] };
    case "read":
      return { OR: [{ ownerId: userId }, { isPublic: true }, { shares: { some: { userId } } }] };
  }
}

/**
 * Loads a depot if the user has the given access, else `null`.
 * Callers treat `null` as "not found", never as "forbidden", so a private depot's existence is not revealed.
 */
export function findDepotForUser<T extends Omit<Prisma.DepotFindFirstArgs, "where"> = object>(
  depotId: string,
  userId: string,
  access: DepotAccess,
  args?: T,
): Promise<Prisma.DepotGetPayload<T> | null> {
  return prisma.depot.findFirst({
    ...args,
    where: { id: depotId, ...depotAccessWhere(userId, access) },
  }) as Promise<Prisma.DepotGetPayload<T> | null>;
}

/** Shares are always returned with the user they are shared with. */
export const SHARE_INCLUDE = { user: { select: { id: true, name: true, email: true } } } as const;
