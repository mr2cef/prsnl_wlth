// scripts/backfill-fx-rates.ts
// Sets Transaction.fxRate to the trade-day rate for all existing transactions.
// Idempotent: run it again after a failed download.
// Usage: npx tsx scripts/backfill-fx-rates.ts

import "dotenv/config";

import { prisma } from "../src/lib/prisma";
import { loadRateRecalculation, writeAtDepotCurrency } from "../src/lib/transactions";

async function main() {
  const depots = await prisma.depot.findMany({ select: { id: true, name: true, currency: true } });
  let failed = 0;
  for (const depot of depots) {
    try {
      const recalculate = await loadRateRecalculation(depot.id, depot.currency);
      const count = await writeAtDepotCurrency(depot.id, depot.currency, recalculate);
      console.log(`${depot.name}: ${count} transactions`);
    } catch (err) {
      failed++;
      console.error(`${depot.name}: ${err instanceof Error ? err.message : err}`);
    }
  }
  if (failed > 0) process.exitCode = 1;
}

main().finally(() => prisma.$disconnect());
