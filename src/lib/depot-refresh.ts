import { computeHoldings } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";
import { refreshFxRate } from "@/lib/stock/fx-rate";
import { refreshTickersNow } from "@/lib/stock/service";

/** Fresh quotes, fundamentals and FX rates for the open positions of a depot. */
export async function refreshDepotNow(depot: { id: string; currency: string }): Promise<void> {
  const transactions = await prisma.transaction.findMany({
    where: { depotId: depot.id },
    orderBy: { date: "asc" },
  });
  const quotes = await refreshTickersNow([...computeHoldings(transactions).keys()]);
  // The listing currencies the valuation converts, taken from the fresh quotes
  const currencies = new Set(
    quotes.flatMap((q) => (q?.currency && q.currency !== depot.currency ? [q.currency] : [])),
  );
  await Promise.all([...currencies].map((c) => refreshFxRate(c, depot.currency)));
}
