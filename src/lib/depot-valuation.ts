import { computeHoldings } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";
import { getCachedFxRate } from "@/lib/stock/fx-service";
import { getCachedQuoteSWR } from "@/lib/stock/service";
import { valueDepot, type DepotValuation } from "@/lib/valuation";

/**
 * Loads a depot's transactions, current quotes and FX rates and values it.
 * The transactions are returned too, so callers do not query them twice.
 */
export async function loadDepotValuation(depot: { id: string; currency: string }) {
  const transactions = await prisma.transaction.findMany({
    where: { depotId: depot.id },
    orderBy: { date: "asc" },
  });

  const tickers = [...computeHoldings(transactions).keys()];
  const quotes = new Map(
    await Promise.all(tickers.map(async (t) => [t, await getCachedQuoteSWR(t)] as const)),
  );

  // Listing currencies of the holdings and currencies the trades were booked in
  const currencies = new Set(
    [
      ...[...quotes.values()].map((q) => q?.currency),
      ...transactions.map((t) => t.currency),
    ].filter((c): c is string => c != null && c !== depot.currency),
  );
  const fxRates = new Map(
    await Promise.all(
      [...currencies].map(async (c) => [c, await getCachedFxRate(c, depot.currency)] as const),
    ),
  );

  const valuation: DepotValuation = valueDepot(transactions, quotes, fxRates, depot.currency);
  return { transactions, valuation };
}
