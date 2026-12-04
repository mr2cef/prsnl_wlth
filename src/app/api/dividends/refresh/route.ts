import { apiRoute } from "@/lib/api/handler";
import { depotAccessWhere } from "@/lib/depot-access";
import { prisma } from "@/lib/prisma";
import { fetchAndUpsertCalendarEvents } from "@/lib/stock/dividend-events";

const RATE_LIMIT_DELAY_MS = 1000;

export const POST = apiRoute({}, async ({ user }) => {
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

  return { ok: true, refreshed: tickers.length };
});
