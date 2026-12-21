import { tooManyRequests } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { claimRefresh, MANUAL_REFRESH_INTERVAL_MS, releaseRefresh } from "@/lib/refresh-limit";
import { fetchAndUpsertCalendarEvents } from "@/lib/stock/dividend-events";

const RATE_LIMIT_DELAY_MS = 1000;

/** Refreshes the dividend calendar of the user's depots; at most once every 15 minutes. */
export const POST = apiRoute({}, async ({ user }) => {
  // One request runs a second per ticker against Yahoo; repeated clicks would pile up
  const key = `dividends:${user.id}`;
  const retryAfterMs = claimRefresh(key);
  if (retryAfterMs > 0) throw tooManyRequests("Refreshed recently", { retryAfterMs });

  try {
    const transactions = await prisma.transaction.findMany({
      where: {
        depot: depotAccessWhere(user.id, "owner"),
        type: { in: ["BUY", "SELL"] },
        ticker: { not: null },
      },
      select: { ticker: true },
      distinct: ["ticker"],
    });
    const tickers = transactions.flatMap((t) => (t.ticker ? [t.ticker] : []));

    // Sequential with a pause, to stay below the data provider's rate limit
    for (const ticker of tickers) {
      await fetchAndUpsertCalendarEvents(ticker);
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY_MS));
    }

    return { retryAfterMs: MANUAL_REFRESH_INTERVAL_MS };
  } catch (err) {
    releaseRefresh(key);
    throw err;
  }
});
