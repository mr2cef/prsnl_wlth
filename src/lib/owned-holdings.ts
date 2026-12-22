import { computeHoldings, type Holding } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";

/** Open positions per ticker across the user's own depots, not those shared with them. */
export async function loadOwnedHoldings(userId: string): Promise<Map<string, Holding>> {
  const transactions = await prisma.transaction.findMany({
    where: { depot: { ownerId: userId } },
    select: { ticker: true, type: true, quantity: true, price: true, fees: true },
    orderBy: { date: "asc" },
  });
  return computeHoldings(transactions);
}
