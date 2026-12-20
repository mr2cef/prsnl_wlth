// Measures the heavy paths against perf.db (scripts/perf-seed.ts): time, heap and the
// longest event-loop block per path. Network is blocked, so Yahoo is never asked.
// The server is roughly 8-10x slower than a laptop; compare runs on the same machine.
// Usage: NODE_OPTIONS=--max-old-space-size=512 npx tsx scripts/perf-bench.ts [--runs 5] [--only name]

// First: points src/lib/prisma.ts at perf.db before it is loaded
import "./perf-db";

import { parseArgs } from "node:util";
import { getHeapStatistics } from "node:v8";

import { subDays, subYears } from "date-fns";

import { PERF_DEPOT_CURRENCY, PERF_USER_ID } from "./perf-db";
import { loadDepotValuation } from "../src/lib/depot-valuation";
import { computePerformanceTimeline } from "../src/lib/performance";
import { prisma } from "../src/lib/prisma";
import { getPriceHistory } from "../src/lib/stock/price-history";
import { getCachedQuoteSWR } from "../src/lib/stock/service";
import { loadStockPage } from "../src/lib/stock/stock-page";
import { loadStockRows } from "../src/lib/stock/stock-rows";

const { values: args } = parseArgs({
  options: { runs: { type: "string", default: "5" }, only: { type: "string" } },
});
const RUNS = Number(args.runs);
const MB = 1024 * 1024;

let networkCalls = 0;
globalThis.fetch = () => {
  networkCalls++;
  return Promise.reject(new Error("network blocked during the measurement"));
};

async function loadDepot() {
  const depot = await prisma.depot.findFirstOrThrow({ where: { ownerId: PERF_USER_ID } });
  const transactions = await prisma.transaction.findMany({
    where: { depotId: depot.id },
    orderBy: { date: "asc" },
  });
  return { depot, transactions };
}

/** The data each page or route loads, through the same functions. */
const PATHS: Record<string, () => Promise<unknown>> = {
  "performance all": async () => {
    const { transactions } = await loadDepot();
    return computePerformanceTimeline(transactions, PERF_DEPOT_CURRENCY);
  },
  "performance 1y": async () => {
    const { transactions } = await loadDepot();
    return computePerformanceTimeline(transactions, PERF_DEPOT_CURRENCY, subYears(new Date(), 1));
  },
  dashboard: async () => {
    const { depot } = await loadDepot();
    const { transactions, valuation } = await loadDepotValuation(depot);
    const sparkline = await computePerformanceTimeline(
      transactions,
      depot.currency,
      subDays(new Date(), 30),
    );
    return { valuation, sparkline };
  },
  "depot page": async () => {
    const { depot } = await loadDepot();
    const { valuation } = await loadDepotValuation(depot);
    const stockRow = await loadStockRows(valuation.holdings.map((h) => h.ticker));
    return valuation.holdings.map((h) => stockRow(h.ticker));
  },
  watchlist: async () => {
    const entries = await prisma.watchlistEntry.findMany({ where: { userId: PERF_USER_ID } });
    const tickers = entries.map((e) => e.ticker);
    return Promise.all([loadStockRows(tickers), Promise.all(tickers.map(getCachedQuoteSWR))]);
  },
  "stock page": () => loadStockPage("PERF17", PERF_USER_ID),
  "price history 5y": () => getPriceHistory("PERF17", subYears(new Date(), 5), new Date()),
};

interface Sample {
  ms: number;
  blockMs: number;
  heapMb: number;
}

/**
 * Runs one path while a 1 ms timer watches the event loop: the largest gap between two
 * ticks is the longest block, what a parallel request (e.g. /api/health) would wait.
 */
async function measure(run: () => Promise<unknown>): Promise<Sample> {
  let heapPeak = 0;
  let blockMs = 0;
  let lastTick = performance.now();
  const tick = () => {
    const now = performance.now();
    blockMs = Math.max(blockMs, now - lastTick);
    lastTick = now;
    heapPeak = Math.max(heapPeak, process.memoryUsage().heapUsed);
  };
  const timer = setInterval(tick, 1);
  const start = performance.now();
  await run();
  const ms = performance.now() - start;
  tick();
  clearInterval(timer);
  return { ms, blockMs, heapMb: heapPeak / MB };
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];
const fmt = (value: number) => value.toFixed(0).padStart(7);

async function main() {
  const limit = getHeapStatistics().heap_size_limit / MB;
  console.log(`heap limit ${limit.toFixed(0)} MB, ${RUNS} runs per path, median (max)\n`);
  if (limit > 700) console.warn("Run with NODE_OPTIONS=--max-old-space-size=512 like the server\n");
  console.log("path                  time ms          block ms         heap MB");

  for (const [name, run] of Object.entries(PATHS)) {
    if (args.only && name !== args.only) continue;
    await run(); // warm-up: module loading, Prisma connection, JIT
    const samples: Sample[] = [];
    for (let i = 0; i < RUNS; i++) samples.push(await measure(run));
    const cols = (["ms", "blockMs", "heapMb"] as const).map((key) => {
      const values = samples.map((s) => s[key]);
      return `${fmt(median(values))} (${fmt(Math.max(...values)).trim()})`.padEnd(17);
    });
    console.log(`${name.padEnd(22)}${cols.join("")}`);
  }
  if (networkCalls > 0) console.warn(`\n${networkCalls} blocked network calls: seed again`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
