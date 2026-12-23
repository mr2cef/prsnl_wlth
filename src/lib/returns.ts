/** Rates of return over a series of depot values with deposits and withdrawals in between. */

/** Value of the depot at the end of a step, usually a day. */
export interface ValueStep {
  value: number;
  /** Deposits minus withdrawals during the step. */
  flow: number;
  /** Share of the whole period left after the step: 1 at the start, 0 at the end. */
  remaining: number;
}

/**
 * Time-weighted growth factor and the largest drop from a peak (0 to -1). Links the growth
 * of every step, so deposits do not count as gains: how the holdings did, whatever was paid
 * in when. Deposits count from the start of a step, withdrawals until its end; that way
 * selling everything does not divide by what is left.
 */
export function timeWeightedGrowth(startValue: number, steps: ValueStep[]) {
  let growth = 1;
  let peak = 1;
  let drawdown = 0;
  let previous = startValue;
  for (const { value, flow } of steps) {
    const before = previous + Math.max(flow, 0);
    const after = value - Math.min(flow, 0);
    if (before > 0) growth *= after / before;
    peak = Math.max(peak, growth);
    drawdown = Math.min(drawdown, growth / peak - 1);
    previous = value;
  }
  return { growth, drawdown };
}

/** Step between tried growth factors, and how many to try above and below 1. */
const SEARCH_STEP = 1.05;
const SEARCH_STEPS = 400;

/**
 * Money-weighted growth factor over the period (internal rate of return, not annualized):
 * the one rate at which start value and flows would have grown to the end value. Null if
 * there is none. Of several solutions the one closest to no change is taken.
 */
export function moneyWeightedGrowth(startValue: number, steps: ValueStep[]): number | null {
  const endValue = steps.at(-1)?.value ?? startValue;
  const flows = steps.filter((s) => s.flow !== 0);
  if (startValue === 0 && flows.length === 0) return null;
  const excess = (growth: number) =>
    flows.reduce((sum, f) => sum + f.flow * growth ** f.remaining, startValue * growth) - endValue;
  const crosses = (a: number, b: number) => excess(a) <= 0 !== excess(b) <= 0;

  for (let i = 0; i < SEARCH_STEPS; i++) {
    const [near, far] = [SEARCH_STEP ** i, SEARCH_STEP ** (i + 1)];
    if (crosses(near, far)) return bisect(excess, near, far);
    if (crosses(1 / far, 1 / near)) return bisect(excess, 1 / far, 1 / near);
  }
  return null;
}

function bisect(f: (x: number) => number, low: number, high: number): number {
  const sign = f(low) <= 0;
  let [a, b] = [low, high];
  for (let i = 0; i < 60; i++) {
    const middle = (a + b) / 2;
    if (f(middle) <= 0 === sign) a = middle;
    else b = middle;
  }
  return (a + b) / 2;
}
