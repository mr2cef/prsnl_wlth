import { subYears } from "date-fns";

import { type Prisma } from "@/generated/prisma/client";
import { positionsByDepot } from "@/lib/holdings";
import { prisma } from "@/lib/prisma";

import { fundamentalsStale, readFundamentals } from "./cache";
import { refreshFundamentalsLater } from "./service";

/** An open position in one depot, serialized for the stock page. */
export interface DepotPosition {
  depotId: string;
  depotName: string;
  depotCurrency: string;
  quantity: number;
  avgCost: number;
  totalCost: number;
  marketValue: number;
  pnl: number;
  pnlPercent: number;
}

const num = (value: Prisma.Decimal | null | undefined) => value?.toNumber() ?? null;
const big = (value: bigint | null | undefined) => (value != null ? Number(value) : null);

/**
 * Everything the stock page shows for one ticker and user, serialized for the client:
 * a year of closes, cached fundamentals, the user's DCF override, watchlist entry, depots
 * and open positions per depot.
 */
export async function loadStockPage(ticker: string, userId: string) {
  const [prices, fundamentals, override, latest, stock, watchlistEntry, depots, trades] =
    await Promise.all([
      prisma.priceCache.findMany({
        where: { ticker, date: { gte: subYears(new Date(), 1) } },
        orderBy: { date: "asc" },
        select: { date: true, close: true, volume: true },
      }),
      readFundamentals(ticker),
      prisma.dcfOverride.findUnique({ where: { userId_ticker: { userId, ticker } } }),
      prisma.priceCache.findFirst({
        where: { ticker },
        orderBy: { date: "desc" },
        select: { close: true, currency: true },
      }),
      prisma.stock.findUnique({
        where: { ticker },
        select: { name: true, sector: true, industry: true, currency: true },
      }),
      prisma.watchlistEntry.findUnique({
        where: { userId_ticker: { userId, ticker } },
        select: { id: true },
      }),
      prisma.depot.findMany({
        where: { ownerId: userId },
        select: { id: true, name: true, currency: true },
        orderBy: { name: "asc" },
      }),
      prisma.transaction.findMany({
        where: { ticker, depot: { ownerId: userId }, type: { in: ["BUY", "SELL"] } },
        orderBy: { date: "asc" },
      }),
    ]);

  if (fundamentalsStale(fundamentals?.fetchedAt)) refreshFundamentalsLater([ticker]);

  const depotById = new Map(depots.map((d) => [d.id, d]));
  const positions: DepotPosition[] = latest?.close
    ? positionsByDepot(trades, ticker, latest.close).flatMap((p): DepotPosition[] => {
        const depot = depotById.get(p.depotId);
        return depot
          ? [
              {
                depotId: p.depotId,
                depotName: depot.name,
                depotCurrency: depot.currency,
                quantity: p.quantity.toNumber(),
                avgCost: p.avgCost.toNumber(),
                totalCost: p.totalCost.toNumber(),
                marketValue: p.marketValue.toNumber(),
                pnl: p.pnl.toNumber(),
                pnlPercent: p.pnlPct.toNumber(),
              },
            ]
          : [];
      })
    : [];

  return {
    stock,
    currentPrice: num(latest?.close),
    currency: latest?.currency ?? stock?.currency ?? null,
    chartData: prices.map((p) => ({
      date: p.date.toISOString().slice(0, 10),
      close: num(p.close),
      volume: p.volume ?? null,
    })),
    fundamentals: {
      peRatio: num(fundamentals?.peRatio),
      pbRatio: num(fundamentals?.pbRatio),
      debtEquity: num(fundamentals?.debtEquity),
      evEbitda: num(fundamentals?.evEbitda),
      dividendYield: num(fundamentals?.dividendYield),
      eps: num(fundamentals?.eps),
      revenue: big(fundamentals?.revenue),
      freeCashFlow: big(fundamentals?.freeCashFlow),
      marketCap: big(fundamentals?.marketCap),
      fetchedAt: fundamentals?.fetchedAt.toISOString() ?? null,
    },
    description: fundamentals?.description ?? null,
    dcfDefaults: {
      fcf: big(fundamentals?.freeCashFlow),
      sharesOutstanding: big(fundamentals?.sharesOutstanding),
    },
    dcfOverride: override && {
      baseFcf: num(override.baseFcf),
      growthRate1: num(override.growthRate1),
      growthRate2: num(override.growthRate2),
      terminalGrowthRate: num(override.terminalGrowthRate),
      discountRate: num(override.discountRate),
      stage1Years: override.stage1Years ?? null,
      stage2Years: override.stage2Years ?? null,
    },
    watchlistId: watchlistEntry?.id ?? null,
    depots: depots.map((d) => ({ id: d.id, name: d.name })),
    positions,
  };
}
