import { notFound, tooManyRequests } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { IdParams } from "@/lib/api/schemas";
import { findDepotForUser } from "@/lib/depot-access";
import { computeHoldings } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";
import { claimRefresh, MANUAL_REFRESH_INTERVAL_MS } from "@/lib/refresh-limit";
import { refreshFxRate } from "@/lib/stock/fx-rate";
import { refreshTickersNow } from "@/lib/stock/service";

/** Refreshes quotes, fundamentals and FX rates of a depot's holdings now, rate-limited. */
export const POST = apiRoute({ params: IdParams }, async ({ user, params }) => {
  const depot = await findDepotForUser(params.id, user.id, "read");
  if (!depot) throw notFound();

  const nextAt = claimRefresh(depot.id);
  if (nextAt) {
    throw tooManyRequests("This depot was refreshed recently", { nextAt: nextAt.toISOString() });
  }

  const transactions = await prisma.transaction.findMany({
    where: { depotId: depot.id },
    orderBy: { date: "asc" },
  });
  const tickers = [...computeHoldings(transactions).keys()];
  await refreshTickersNow(tickers);

  const stocks = await prisma.stock.findMany({
    where: { ticker: { in: tickers } },
    select: { currency: true },
  });
  const currencies = new Set(stocks.flatMap((s) => (s.currency ? [s.currency] : [])));
  currencies.delete(depot.currency);
  await Promise.all([...currencies].map((c) => refreshFxRate(c, depot.currency)));

  return { nextAt: new Date(Date.now() + MANUAL_REFRESH_INTERVAL_MS).toISOString() };
});
