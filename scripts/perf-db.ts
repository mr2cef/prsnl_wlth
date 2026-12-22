// The database of the load measurement, separate from dev.db. Imported first by
// perf-seed.ts and perf-bench.ts, so src/lib/prisma.ts connects to it.

import { join } from "node:path";

// Relative paths (perf.db, prisma.config.ts) resolve from the repo root, wherever it is run
process.chdir(join(__dirname, ".."));

export const PERF_DB_URL = "file:./perf.db";
process.env.DATABASE_URL = PERF_DB_URL;

/** Owner of the measured depot and watchlist. */
export const PERF_USER_ID = "perf-user";
export const PERF_DEPOT_CURRENCY = "EUR";
