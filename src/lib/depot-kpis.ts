import { differenceInCalendarDays, parseISO } from "date-fns";

import { filterByRange, type DateRange } from "@/lib/chart-range";
import type { ChartPoint } from "@/lib/performance-timeline";
import { moneyWeightedGrowth, timeWeightedGrowth, type ValueStep } from "@/lib/returns";

const DAYS_PER_YEAR = 365.25;
/** Overdrafts below this share of the holdings are rounding or fees, not a missing deposit. */
const CASH_TOLERANCE = 0.01;

/** A return over a period, in percent. */
export interface PeriodReturn {
  pct: number;
  /** Per year. Null up to a year: it would extrapolate a few weeks into an annual rate. */
  annualPct: number | null;
}

export interface DepotKpis {
  marketValue: number;
  /** Tickers valued at their trade price because no close is known. */
  atCost: string[];
  /** Last day on which cash was clearly negative, so deposits before it are missing. */
  cashShortUntil: string | null;
  /** From the first to the last day of the range. */
  range: {
    startValue: number;
    /** Deposits minus withdrawals. */
    netDeposits: number;
    gainLoss: number;
    dividends: number;
    /** What the invested money earned. Null, like the next two, while cash is short. */
    moneyWeighted: PeriodReturn | null;
    /** How the holdings did, regardless of when money was paid in. */
    timeWeighted: PeriodReturn | null;
    drawdownPct: number | null;
  };
  /** From the first transaction to the last day of the range. */
  sinceStart: {
    invested: number;
    gainLoss: number;
    /** Gain relative to the money paid in. */
    returnPct: number | null;
    /** Money-weighted, per year. */
    annualPct: number | null;
  };
}

/** What `GET /api/depots/:id/performance` returns. */
export interface DepotPerformance {
  points: ChartPoint[];
  /** Null without points in the range. */
  kpis: DepotKpis | null;
}

/**
 * Purchases without the deposits that paid for them leave negative cash. The value is too
 * low then, and returns on it are meaningless.
 */
const isCashShort = (p: ChartPoint) =>
  p.stockHoldings - p.totalDepotValue > Math.max(p.stockHoldings * CASH_TOLERANCE, 0.01);

/**
 * KPIs of a range and since the start, from the whole daily timeline: a thinned one would
 * miss the lows between its points. Null without points in the range.
 */
export function depotKpis(timeline: ChartPoint[], range: DateRange): DepotKpis | null {
  const visible = filterByRange(timeline, range);
  const [first, last] = [visible[0], visible.at(-1)];
  if (!first || !last) return null;

  const history = filterByRange(timeline, { to: last.date });
  // From the first day on, everything was paid in; later ranges start with the value they show
  const selected = first === timeline[0] ? periodReturns(history) : periodReturns(visible, first);
  const all = periodReturns(history);
  const start = first === timeline[0] ? null : first;
  const startValue = start?.totalDepotValue ?? 0;
  const netDeposits = last.investedCapital - (start?.investedCapital ?? 0);
  const gainLoss = last.totalDepotValue - last.investedCapital;
  const shortDay = history.findLast(isCashShort)?.date ?? null;

  return {
    marketValue: last.totalDepotValue,
    atCost: last.atCost ?? [],
    cashShortUntil: shortDay,
    range: {
      startValue,
      netDeposits,
      gainLoss: last.totalDepotValue - startValue - netDeposits,
      dividends: last.dividendAccumulated - (start?.dividendAccumulated ?? 0),
      ...selected,
    },
    sinceStart: {
      invested: last.investedCapital,
      gainLoss,
      returnPct:
        shortDay === null && last.investedCapital > 0
          ? (gainLoss / last.investedCapital) * 100
          : null,
      annualPct: all.moneyWeighted?.annualPct ?? null,
    },
  };
}

/** Returns over consecutive days, after `start` or, without it, from an empty depot on. */
function periodReturns(days: ChartPoint[], start?: ChartPoint) {
  const none = { moneyWeighted: null, timeWeighted: null, drawdownPct: null };
  const run = start ? days.slice(1) : days;
  const [first, last] = [run[0], run.at(-1)];
  if (!first || !last || days.some(isCashShort)) return none;

  const lastDay = parseISO(last.date);
  const length = Math.max(
    differenceInCalendarDays(lastDay, parseISO(start?.date ?? first.date)),
    1,
  );
  let invested = start?.investedCapital ?? 0;
  const steps: ValueStep[] = run.map((p) => {
    const flow = p.investedCapital - invested;
    invested = p.investedCapital;
    const remaining = flow && differenceInCalendarDays(lastDay, parseISO(p.date)) / length;
    return { value: p.totalDepotValue, flow, remaining };
  });

  const startValue = start?.totalDepotValue ?? 0;
  const asReturn = (growth: number): PeriodReturn => ({
    pct: (growth - 1) * 100,
    annualPct: length > 366 ? (growth ** (DAYS_PER_YEAR / length) - 1) * 100 : null,
  });
  const { growth, drawdown } = timeWeightedGrowth(startValue, steps);
  const moneyGrowth = moneyWeightedGrowth(startValue, steps);
  const hadValue = startValue > 0 || steps.some((s) => s.value > 0);
  return {
    moneyWeighted: moneyGrowth === null ? null : asReturn(moneyGrowth),
    timeWeighted: hadValue ? asReturn(growth) : null,
    drawdownPct: hadValue ? drawdown * 100 : null,
  };
}
