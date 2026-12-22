import { differenceInCalendarDays, parseISO } from "date-fns";

import type { ChartPoint } from "@/lib/performance-timeline";

const DAYS_PER_YEAR = 365.25;

export interface DepotKpis {
  invested: number;
  marketValue: number;
  /** Null while holdings are valued at their trade price: that would show made-up gains. */
  gainLoss: number | null;
  returnPct: number | null;
  /** Null under a year: it would extrapolate a few weeks into an annual rate. */
  cagrPct: number | null;
  /** Tickers valued at their trade price. */
  atCost: string[];
}

/** KPIs at the last point of the range; CAGR over the days from the first. Null without points. */
export function depotKpis(points: ChartPoint[]): DepotKpis | null {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return null;

  const { investedCapital: invested, totalDepotValue: marketValue, atCost = [] } = last;
  const gainLoss = atCost.length > 0 ? null : marketValue - invested;
  const measurable = gainLoss !== null && invested > 0;
  const days = differenceInCalendarDays(parseISO(last.date), parseISO(first.date));
  return {
    invested,
    marketValue,
    gainLoss,
    returnPct: measurable ? (gainLoss / invested) * 100 : null,
    cagrPct:
      measurable && days >= 365
        ? (Math.pow(marketValue / invested, DAYS_PER_YEAR / days) - 1) * 100
        : null,
    atCost,
  };
}
