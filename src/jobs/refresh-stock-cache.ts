import { Cron } from "croner";

import { prisma } from "@/lib/prisma";
import { fetchAndUpsertCalendarEvents } from "@/lib/stock/dividend-events";
import { getCachedQuote, getCachedFundamentals } from "@/lib/stock/service";

let jobStarted = false; // Guard against double-registration in dev HMR

export function startStockRefreshJob() {
  if (jobStarted) return;
  jobStarted = true;

  new Cron(
    "0 2 * * *", // 02:00 nightly
    {
      protect: true, // prevent overlapping runs
      timezone: "Europe/Berlin", // ensures job runs after all EU markets close
      catch: (err: unknown) => {
        console.error("[stock-refresh] Job error:", err);
      },
    },
    async () => {
      console.info("[stock-refresh] Starting nightly cache refresh");
      // Gather all distinct tickers from Transaction + WatchlistEntry
      const [txnTickers, watchlistTickers] = await Promise.all([
        prisma.transaction.findMany({ distinct: ["ticker"], select: { ticker: true } }),
        prisma.watchlistEntry.findMany({ distinct: ["ticker"], select: { ticker: true } }),
      ]);
      const allTickers = [
        ...new Set([
          ...txnTickers.map((t) => t.ticker).filter((tk): tk is string => tk !== null),
          ...watchlistTickers.map((t) => t.ticker),
        ]),
      ];

      console.info(`[stock-refresh] Refreshing ${allTickers.length} tickers`);

      for (const ticker of allTickers) {
        try {
          await getCachedQuote(ticker); // cache.ts handles staleness — may skip if fresh
          await getCachedFundamentals(ticker); // same
          await fetchAndUpsertCalendarEvents(ticker); // Phase 8: dividend calendar events
        } catch (err) {
          console.error(`[stock-refresh] Error refreshing ${ticker}:`, err);
        }
        // 1500ms delay between tickers — prevents Yahoo 429 in batch
        await new Promise((r) => setTimeout(r, 1500));
      }

      console.info("[stock-refresh] Nightly refresh complete");
    },
  );
}
