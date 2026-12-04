/**
 * Pure DCF (Discounted Cash Flow) computation functions.
 *
 * Three-stage model:
 *   Stage 1: FCF grows at growthRate1 for stage1Years
 *   Stage 2: FCF grows at growthRate2 for stage2Years
 *   Terminal: Gordon Growth Model perpetuity at terminalGrowthRate
 *
 * All rates are decimals (e.g. 0.10 = 10%). UI handles display conversion.
 */

export interface DcfInputs {
  baseFcf: number;
  growthRate1: number;
  growthRate2: number;
  terminalGrowthRate: number;
  discountRate: number;
  stage1Years: number;
  stage2Years: number;
  sharesOutstanding: number;
}

export interface DcfResult {
  intrinsicValueTotal: number;
  intrinsicValuePerShare: number;
  terminalValue: number;
}

export interface DcfError {
  error: string;
}

export const DCF_DEFAULTS = {
  growthRate1: 0.1,
  growthRate2: 0.07,
  terminalGrowthRate: 0.03,
  discountRate: 0.1,
  stage1Years: 5,
  stage2Years: 5,
} as const;

export function isDcfError(result: DcfResult | DcfError): result is DcfError {
  return "error" in result;
}

export function computeDcf(inputs: DcfInputs): DcfResult | DcfError {
  const {
    baseFcf,
    growthRate1,
    growthRate2,
    terminalGrowthRate,
    discountRate,
    stage1Years,
    stage2Years,
    sharesOutstanding,
  } = inputs;

  if (discountRate <= terminalGrowthRate) {
    return { error: "invalid_rates" };
  }

  if (sharesOutstanding <= 0) {
    return { error: "invalid_shares" };
  }

  let pvTotal = 0;
  let fcf = baseFcf;
  let year = 0;

  // Stage 1: grow at growthRate1
  for (let i = 0; i < stage1Years; i++) {
    year++;
    fcf = fcf * (1 + growthRate1);
    pvTotal += fcf / Math.pow(1 + discountRate, year);
  }

  // Stage 2: grow at growthRate2
  for (let i = 0; i < stage2Years; i++) {
    year++;
    fcf = fcf * (1 + growthRate2);
    pvTotal += fcf / Math.pow(1 + discountRate, year);
  }

  // Terminal value via Gordon Growth Model
  const fcfNext = fcf * (1 + terminalGrowthRate);
  const terminalValue = fcfNext / (discountRate - terminalGrowthRate);
  const pvTerminal = terminalValue / Math.pow(1 + discountRate, year);

  const intrinsicValueTotal = pvTotal + pvTerminal;
  const intrinsicValuePerShare = intrinsicValueTotal / sharesOutstanding;

  return {
    intrinsicValueTotal,
    intrinsicValuePerShare,
    terminalValue,
  };
}

export function computeMarginOfSafety(
  intrinsicValue: number,
  marketPrice: number,
): { marginPct: number; marginDollar: number } {
  const marginDollar = intrinsicValue - marketPrice;
  const marginPct = marketPrice > 0 ? (marginDollar / marketPrice) * 100 : 0;
  return { marginPct, marginDollar };
}

/** Inputs as edited in the calculator: FCF and shares may be unknown. */
export type DcfDraft = Omit<DcfInputs, "baseFcf" | "sharesOutstanding"> & {
  baseFcf: number | null;
  sharesOutstanding: number | null;
};

/** A user's saved assumptions; null fields fall back to the defaults. */
export type DcfOverride = { [K in keyof Omit<DcfDraft, "sharesOutstanding">]: number | null };

export interface DcfApiDefaults {
  fcf: number | null;
  sharesOutstanding: number | null;
}

/** Starting inputs: the saved override where set, else Yahoo's FCF/shares and DCF_DEFAULTS. */
export function buildDcfDraft(api: DcfApiDefaults, override: DcfOverride | null): DcfDraft {
  return {
    ...DCF_DEFAULTS,
    ...Object.fromEntries(Object.entries(override ?? {}).filter(([, v]) => v != null)),
    baseFcf: override?.baseFcf ?? api.fcf,
    sharesOutstanding: api.sharesOutstanding,
  };
}

/** Null while FCF or shares are unknown. */
export function toDcfInputs(draft: DcfDraft): DcfInputs | null {
  const { baseFcf, sharesOutstanding } = draft;
  if (baseFcf == null || sharesOutstanding == null) return null;
  return { ...draft, baseFcf, sharesOutstanding };
}

export interface DcfValuation extends DcfResult {
  /** Null without a market price. */
  margin: { marginPct: number; marginDollar: number } | null;
}

/** DCF result plus margin of safety against the current price. */
export function valueWithDcf(
  inputs: DcfInputs,
  currentPrice: number | null,
): DcfValuation | DcfError {
  const result = computeDcf(inputs);
  if (isDcfError(result)) return result;
  const margin =
    currentPrice != null
      ? computeMarginOfSafety(result.intrinsicValuePerShare, currentPrice)
      : null;
  return { ...result, margin };
}

export interface SensitivityTable {
  discountRates: number[];
  terminalGrowthRates: number[];
  /** rows: terminal growth rate, columns: discount rate; null where the model is invalid */
  values: (DcfValuation | null)[][];
}

/**
 * `steps * 2 + 1` rates around `center`. A non-negative center keeps the axis at or
 * above 0 by shifting the window up, so the input itself is always on the axis.
 */
function rateAxis(center: number, steps: number, stepSize: number): number[] {
  const lowest = center - steps * stepSize;
  const start = center >= 0 ? Math.max(lowest, 0) : lowest;
  // + 0 turns -0 into 0
  return Array.from(
    { length: steps * 2 + 1 },
    (_, i) => Number((start + i * stepSize).toFixed(4)) + 0,
  );
}

/** Intrinsic value across discount rate × terminal growth rate, centered on the inputs. */
export function computeSensitivity(
  inputs: DcfInputs,
  currentPrice: number | null,
  steps = 2,
  stepSize = 0.01,
): SensitivityTable {
  const discountRates = rateAxis(inputs.discountRate, steps, stepSize);
  const terminalGrowthRates = rateAxis(inputs.terminalGrowthRate, steps, stepSize);
  const values = terminalGrowthRates.map((terminalGrowthRate) =>
    discountRates.map((discountRate) => {
      const v = valueWithDcf({ ...inputs, terminalGrowthRate, discountRate }, currentPrice);
      return isDcfError(v) ? null : v;
    }),
  );
  return { discountRates, terminalGrowthRates, values };
}
