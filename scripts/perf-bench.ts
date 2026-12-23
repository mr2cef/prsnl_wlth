// Measures the heavy paths against perf.db (scripts/perf-seed.ts): time, heap and the
// longest event-loop block per path. Network is blocked, so Yahoo is never asked.
// The server is roughly 8-10x slower than a laptop; compare runs on the same machine.
// Usage: NODE_OPTIONS="--max-old-space-size=512 --expose-gc" npx tsx scripts/perf-bench.ts [--runs 5] [--only name]

// First: points src/lib/prisma.ts at perf.db before it is loaded
import "./perf-db";

import { parseArgs } from "node:util";
import { getHeapStatistics } from "node:v8";

import { subYears } from "date-fns";

import { PERF_USER_ID } from "./perf-db";
import { filterByRange, presetRange, type DateRange } from "../src/lib/chart-range";
import { findDepotForUser } from "../src/lib/depot-access";
import { depotKpis } from "../src/lib/depot-kpis";
import { pricesWritten } from "../src/lib/depot-snapshot";
import { loadDepotValuation } from "../src/lib/depot-valuation";
import { computeHoldings } from "../src/lib/holdings";
import { loadPerformanceTimeline } from "../src/lib/performance";
import { thinTimeline } from "../src/lib/performance-timeline";
import { prisma } from "../src/lib/prisma";
import { isoDay } from "../src/lib/stock/fx-history";
import { getOldestFxTimestamp } from "../src/lib/stock/fx-rate";
import { getPriceHistory } from "../src/lib/stock/price-history";
import { getCachedQuotesSWR } from "../src/lib/stock/service";
import { loadStockPage } from "../src/lib/stock/stock-page";
import { loadStockRows } from "../src/lib/stock/stock-rows";

const { values: args } = parseArgs({
  options: { runs: { type: "string", default: "5" }, only: { type: "string" } },
});
const RUNS = Number(args.runs);
const MB = 1024 * 1024;
const gc = (globalThis as { gc?: () => void }).gc;

let networkCalls = 0;
globalThis.fetch = () => {
  networkCalls++;
  return Promise.reject(new Error("network blocked during the measurement"));
};

const loadDepot = () => prisma.depot.findFirstOrThrow({ where: { ownerId: PERF_USER_ID } });

/** The performance route: depot, its transactions, KPIs and thinned points of the range. */
async function performanceRoute(range: DateRange = {}) {
  const depot = await loadDepot();
  const transactions = await prisma.transaction.findMany({
    where: { depotId: depot.id },
    orderBy: { date: "asc" },
  });
  const timeline = await loadPerformanceTimeline(depot, transactions);
  return {
    points: thinTimeline(filterByRange(timeline, range), transactions),
    kpis: depotKpis(timeline, range),
  };
}

/** The data each page or route loads, through the same functions. */
const PATHS: Record<string, () => Promise<unknown>> = {
  // Without stored days: the first call after a deploy or an edit of an early transaction
  "performance cold": async () => {
    pricesWritten();
    await prisma.depotSnapshot.deleteMany();
    return performanceRoute();
  },
  // Stored days, recent ones recomputed: a call after the reuse window or a new quote
  "performance stored": () => {
    pricesWritten();
    return performanceRoute();
  },
  // Within the reuse window
  "performance all": () => performanceRoute(),
  "performance daily": () => performanceRoute(presetRange("1Y")),
  dashboard: async () => {
    const depot = await loadDepot();
    const { transactions, valuation } = await loadDepotValuation(depot);
    const sparkline = await loadPerformanceTimeline(depot, transactions, presetRange("1M"));
    return { valuation, sparkline };
  },
  "depot page": async () => {
    const { id } = await loadDepot();
    const depot = await findDepotForUser(id, PERF_USER_ID, "read", {
      include: { owner: { select: { id: true, name: true } }, _count: true },
    });
    if (!depot) throw new Error("perf depot missing: seed again");
    const { transactions, valuation } = await loadDepotValuation(depot);
    const [stockRow] = await Promise.all([
      loadStockRows(valuation.holdings.map((h) => h.ticker)),
      getOldestFxTimestamp(
        valuation.foreignCurrencies.map((c) => ({ from: c, to: depot.currency })),
      ),
    ]);
    return [valuation.holdings.map((h) => stockRow(h.ticker)), [...transactions].reverse()];
  },
  watchlist: async () => {
    const entries = await prisma.watchlistEntry.findMany({
      where: { userId: PERF_USER_ID },
      include: {
        stock: { select: { name: true, currency: true } },
        tags: { include: { tag: { select: { id: true, name: true, color: true } } } },
      },
      orderBy: { addedAt: "asc" },
    });
    const tickers = entries.map((e) => e.ticker);
    const owned = await prisma.transaction.findMany({
      where: { depot: { ownerId: PERF_USER_ID } },
      select: { ticker: true, type: true, quantity: true, price: true, fees: true },
      orderBy: { date: "asc" },
    });
    return Promise.all([
      loadStockRows(tickers),
      getCachedQuotesSWR(tickers),
      computeHoldings(owned),
      prisma.tag.findMany({ where: { userId: PERF_USER_ID }, orderBy: { name: "asc" } }),
    ]);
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
 * Heap is the peak above the heap after a GC, so garbage of earlier runs does not count.
 */
async function measure(run: () => Promise<unknown>): Promise<Sample> {
  gc?.();
  const heapBase = process.memoryUsage().heapUsed;
  let heapPeak = heapBase;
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
  return { ms, blockMs, heapMb: (heapPeak - heapBase) / MB };
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * The seed counts as fresh on its own day only. A stale quote or FX rate would make the
 * pages call after(), which throws outside a request, and Yahoo, which is blocked.
 */
async function assertFreshSeed() {
  const oldest = await prisma.fxRateCache.findFirst({ orderBy: { fetchedAt: "asc" } });
  if (!oldest || isoDay(oldest.fetchedAt) !== isoDay(new Date())) {
    throw new Error("perf.db is missing or not from today: npx tsx scripts/perf-seed.ts");
  }
}
const fmt = (value: number) => value.toFixed(0).padStart(7);

async function main() {
  if (!Number.isInteger(RUNS) || RUNS < 1) throw new Error("--runs must be a positive integer");
  if (args.only && !(args.only in PATHS)) {
    throw new Error(`--only: unknown path, one of ${Object.keys(PATHS).join(", ")}`);
  }
  await assertFreshSeed();
  const limit = getHeapStatistics().heap_size_limit / MB;
  console.log(`heap limit ${limit.toFixed(0)} MB, ${RUNS} runs per path, median (max)\n`);
  if (limit > 700) console.warn("Run with NODE_OPTIONS=--max-old-space-size=512 like the server\n");
  if (!gc) console.warn("Without --expose-gc in NODE_OPTIONS, heap includes earlier garbage\n");
  console.log("path                  time ms          block ms         heap +MB         JSON KB");

  for (const [name, run] of Object.entries(PATHS)) {
    if (args.only && name !== args.only) continue;
    // Warm-up (module loading, Prisma connection, JIT) and size of the answer as JSON
    const bytes = Buffer.byteLength(
      JSON.stringify(await run(), (_, v: unknown) =>
        typeof v === "bigint" ? v.toString() : v instanceof Map ? Object.fromEntries(v) : v,
      ),
    );
    const samples: Sample[] = [];
    for (let i = 0; i < RUNS; i++) samples.push(await measure(run));
    const cols = (["ms", "blockMs", "heapMb"] as const).map((key) => {
      const values = samples.map((s) => s[key]);
      return `${fmt(median(values))} (${fmt(Math.max(...values)).trim()})`.padEnd(17);
    });
    console.log(`${name.padEnd(22)}${cols.join("")}${fmt(bytes / 1024)}`);
  }
  if (networkCalls > 0) console.warn(`\n${networkCalls} blocked network calls: seed again`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
