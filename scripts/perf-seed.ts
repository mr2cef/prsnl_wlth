// Fills perf.db with a realistic amount of data for scripts/perf-bench.ts, without network:
// 1 depot with ~175 transactions since 2020-12, 40 tickers (EUR/USD/GBP) with daily closes
// up to today, USD/GBP → EUR history, fundamentals and a watchlist. Deterministic, so runs
// compare. Quotes count as fresh for one day only: seed again on the day of the measurement.
// Usage: npx tsx scripts/perf-seed.ts

// First: points src/lib/prisma.ts at perf.db before it is loaded
import "./perf-db";

import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

import { PERF_DB_URL, PERF_DEPOT_CURRENCY, PERF_USER_ID } from "./perf-db";
import { Prisma } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";

const START = new Date("2020-12-01T00:00:00.000Z");
const TODAY = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
const CURRENCIES = [
  { currency: "EUR", suffix: ".DE", count: 16 },
  { currency: "USD", suffix: "", count: 16 },
  { currency: "GBP", suffix: ".L", count: 8 },
] as const;
const FX_START = { USD: 0.82, GBP: 1.1 } as const;
const WATCHLIST_SIZE = 30;
const BATCH = 5000;

/** Mulberry32: the same sequence on every run. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// One generator per series: a series that grows by a day keeps all earlier values and
// does not shift the draws of the others, so runs on different days compare
const rand = random(20201201);
const between = (min: number, max: number) => min + rand() * (max - min);
const round = (value: number, digits: number) => Number(value.toFixed(digits));

/** Weekdays from START to the day before TODAY: the closed trading days. */
function tradingDays(): Date[] {
  const days: Date[] = [];
  // In UTC: date-fns steps in local time and would shift summer days to 23:00 UTC
  for (let t = START.getTime(); t < TODAY.getTime(); t += 86_400_000) {
    const day = new Date(t);
    if (day.getUTCDay() % 6 !== 0) days.push(day);
  }
  return days;
}

/** A random walk with the given daily volatility, one value per day. */
function walk(next: () => number, start: number, days: number, volatility: number): number[] {
  const values: number[] = [];
  let value = start;
  for (let i = 0; i < days; i++) {
    value *= 1 + (next() - 0.49) * 2 * volatility;
    values.push(value);
  }
  return values;
}

async function insertInBatches<T>(rows: T[], insert: (batch: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += BATCH) await insert(rows.slice(i, i + BATCH));
}

async function main() {
  // A journal left by an aborted run would be replayed into the fresh database
  for (const suffix of ["", "-journal", "-wal", "-shm"])
    rmSync(`perf.db${suffix}`, { force: true });
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: PERF_DB_URL },
    stdio: ["ignore", "ignore", "inherit"],
  });

  const days = tradingDays();
  const dayIndex = new Map(days.map((d, i) => [d.getTime(), i]));
  const now = new Date();

  // FX history up to yesterday, like the closes Yahoo delivers
  const fx = Object.fromEntries(
    Object.entries(FX_START).map(([c, start], i) => [
      c,
      walk(random(1000 + i), start, days.length, 0.004),
    ]),
  ) as Record<keyof typeof FX_START, number[]>;
  const rateOn = (currency: string, day: Date) =>
    currency === PERF_DEPOT_CURRENCY
      ? 1
      : fx[currency as keyof typeof FX_START][dayIndex.get(day.getTime()) ?? days.length - 1];
  await prisma.fxRateHistory.createMany({
    data: Object.entries(fx).flatMap(([fromCurrency, rates]) =>
      rates.map((rate, i) => ({
        fromCurrency,
        toCurrency: PERF_DEPOT_CURRENCY,
        date: days[i],
        rate: new Prisma.Decimal(round(rate, 6)),
      })),
    ),
  });
  await prisma.fxRateCache.createMany({
    data: Object.entries(fx).map(([fromCurrency, rates]) => ({
      fromCurrency,
      toCurrency: PERF_DEPOT_CURRENCY,
      rate: new Prisma.Decimal(round(rates.at(-1) ?? 1, 6)),
      fetchedAt: now,
    })),
  });

  // Stocks with closes on every trading day plus today's quote
  const stocks = CURRENCIES.flatMap(({ currency, suffix, count }) =>
    Array.from({ length: count }, () => ({ currency, suffix })),
  ).map(({ currency, suffix }, i) => ({
    ticker: `PERF${String(i + 1).padStart(2, "0")}${suffix}`,
    currency,
    closes: walk(random(i + 1), between(15, 400), days.length + 1, 0.015),
  }));
  await prisma.stock.createMany({
    data: stocks.map(({ ticker, currency }, i) => ({
      ticker,
      currency,
      name: `Perf Stock ${i + 1}`,
      sector: "Industrials",
      industry: "Machinery",
    })),
  });
  const priceRows = stocks.flatMap(({ ticker, currency, closes }) =>
    [...days, TODAY].map((date, i) => {
      const close = round(closes[i], 4);
      return {
        ticker,
        date,
        open: close,
        high: round(close * 1.01, 4),
        low: round(close * 0.99, 4),
        close,
        volume: Math.round(1e4 + ((close * 7919) % 1) * 1e6),
        currency,
      };
    }),
  );
  await insertInBatches(priceRows, (data) => prisma.priceCache.createMany({ data }));
  await prisma.fundamentalsCache.createMany({
    data: stocks.map(({ ticker }) => ({
      ticker,
      peRatio: round(between(8, 30), 2),
      pbRatio: round(between(0.8, 5), 2),
      evEbitda: round(between(5, 20), 2),
      debtEquity: round(between(0.1, 2), 2),
      dividendYield: round(between(0, 0.05), 4),
      eps: round(between(1, 10), 2),
      revenue: BigInt(Math.round(between(1e9, 5e10))),
      freeCashFlow: BigInt(Math.round(between(1e8, 5e9))),
      marketCap: BigInt(Math.round(between(5e9, 2e11))),
      sharesOutstanding: BigInt(Math.round(between(1e8, 2e9))),
      totalDebt: BigInt(Math.round(between(1e8, 1e10))),
      totalCash: BigInt(Math.round(between(1e8, 1e10))),
      description: "Synthetic stock for the load measurement.",
      fetchedAt: now,
    })),
  });

  await prisma.user.create({
    data: {
      id: PERF_USER_ID,
      name: "Perf",
      email: "perf@depot.local",
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    },
  });
  const depot = await prisma.depot.create({
    data: { ownerId: PERF_USER_ID, name: "Perf depot", currency: PERF_DEPOT_CURRENCY },
  });

  // ~175 transactions: monthly deposits, one first buy per ticker, top-ups, sells, dividends
  const transactions: Prisma.TransactionCreateManyInput[] = [];
  const held = new Map<string, number>();
  const cash = (date: Date, amount: number) =>
    transactions.push({
      depotId: depot.id,
      type: "CASH_IN",
      date,
      price: amount,
      currency: PERF_DEPOT_CURRENCY,
    });
  const trade = (type: "BUY" | "SELL" | "DIVIDEND", stockIdx: number, dayIdx: number) => {
    const { ticker, currency, closes } = stocks[stockIdx];
    const date = days[dayIdx];
    const fxRate = round(rateOn(currency, date), 6);
    const price = round(closes[dayIdx], 4);
    const owned = held.get(ticker) ?? 0;
    if (type === "DIVIDEND") {
      if (owned === 0) return;
      const amount = round(owned * price * 0.01, 2);
      transactions.push({ depotId: depot.id, ticker, type, date, price: amount, currency, fxRate });
      return;
    }
    const quantity =
      type === "BUY" ? Math.max(1, Math.round(2000 / (price * fxRate))) : Math.floor(owned / 2);
    if (quantity === 0) return;
    held.set(ticker, owned + (type === "BUY" ? quantity : -quantity));
    transactions.push({
      depotId: depot.id,
      ticker,
      type,
      date,
      quantity,
      price,
      fees: 4.9,
      currency,
      fxRate,
    });
  };

  // Enough cash for all buys, so the balance never goes negative
  cash(days[0], 90000);
  for (let month = 1; month * 21 < days.length; month++) cash(days[month * 21], 1500);
  stocks.forEach((_, i) => trade("BUY", i, i * 6));
  for (let i = 0; i < 30; i++) trade("BUY", i % 40, 300 + i * 40);
  for (let i = 0; i < 12; i++) trade("SELL", (i * 3) % 40, 500 + i * 80);
  for (let i = 0; i < 25; i++) trade("DIVIDEND", (i * 7) % 40, 400 + i * 45);
  await prisma.transaction.createMany({ data: transactions });

  // Watchlist: most of the held tickers plus a few others, with tags
  const tags = await Promise.all(
    ["Quality", "Dividend", "Turnaround"].map((name) =>
      prisma.tag.create({ data: { userId: PERF_USER_ID, name } }),
    ),
  );
  for (const [i, { ticker }] of stocks.slice(0, WATCHLIST_SIZE).entries()) {
    await prisma.watchlistEntry.create({
      data: {
        userId: PERF_USER_ID,
        ticker,
        tags: { create: [{ tagId: tags[i % tags.length].id }] },
      },
    });
  }

  console.log(
    `perf.db: ${stocks.length} tickers, ${priceRows.length} closes, ` +
      `${transactions.length} transactions, ${WATCHLIST_SIZE} watchlist entries`,
  );
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
