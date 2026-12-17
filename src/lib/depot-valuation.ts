import { computeHoldings, type TxnInput } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";
import { getCachedFxRate } from "@/lib/stock/fx-rate";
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
  return { transactions, valuation: await valueTransactions(transactions, depot.currency) };
}

/**
 * Values transactions of one depot with current quotes and FX rates. Positions depend
 * only on their own ticker's transactions, so a subset values those positions exactly.
 *
 * @param transactions sorted by date ascending
 */
export async function valueTransactions(
  transactions: TxnInput[],
  depotCurrency: string,
): Promise<DepotValuation> {
  const tickers = [...computeHoldings(transactions).keys()];
  const quotes = new Map(
    await Promise.all(tickers.map(async (t) => [t, await getCachedQuoteSWR(t)] as const)),
  );

  // Today's rates for the listing currencies; transactions carry their trade-day rate
  const currencies = new Set(
    [...quotes.values()]
      .map((q) => q?.currency)
      .filter((c): c is string => c != null && c !== depotCurrency),
  );
  const fxRates = new Map(
    await Promise.all(
      [...currencies].map(async (c) => [c, await getCachedFxRate(c, depotCurrency)] as const),
    ),
  );

  return valueDepot(transactions, quotes, fxRates, depotCurrency);
}
