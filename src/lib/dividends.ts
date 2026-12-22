import { addDays, subDays } from "date-fns";

import { loadOwnedHoldings } from "@/lib/owned-holdings";
import { prisma } from "@/lib/prisma";

/** One line of the dividend calendar; amounts as fixed-point strings. */
export interface DividendRow {
  ticker: string;
  name: string | null;
  exDate: string; // ISO string
  estPayout: string;
  sharesHeld: string;
  amountPerShare: string;
  currency: string;
  isPast: boolean;
}

const DAYS_BACK = 30;
const DAYS_AHEAD = 90;

/** Announced dividends of the stocks the user holds, last month to next three months. */
export async function loadDividendRows(userId: string): Promise<DividendRow[]> {
  const holdings = await loadOwnedHoldings(userId);
  const now = new Date();
  const dividends = await prisma.dividend.findMany({
    where: {
      ticker: { in: [...holdings.keys()] },
      source: "announced",
      exDate: { gte: subDays(now, DAYS_BACK), lte: addDays(now, DAYS_AHEAD) },
    },
    include: { stock: { select: { name: true } } },
    orderBy: { exDate: "asc" },
  });

  return dividends.flatMap((d) => {
    const shares = holdings.get(d.ticker)?.quantity;
    if (!shares) return [];
    return {
      ticker: d.ticker,
      name: d.stock.name,
      exDate: d.exDate.toISOString(),
      estPayout: shares.times(d.amount).toFixed(2),
      sharesHeld: shares.toString(),
      amountPerShare: d.amount.toFixed(2),
      currency: d.currency,
      isPast: d.exDate < now,
    };
  });
}
