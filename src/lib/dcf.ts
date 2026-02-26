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
  growthRate1: 0.10,
  growthRate2: 0.07,
  terminalGrowthRate: 0.03,
  discountRate: 0.10,
  stage1Years: 5,
  stage2Years: 5,
} as const;

export function isDcfError(result: DcfResult | DcfError): result is DcfError {
  return 'error' in result;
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
    return { error: 'invalid_rates' };
  }

  if (sharesOutstanding <= 0) {
    return { error: 'invalid_shares' };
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
  marketPrice: number
): { marginPct: number; marginDollar: number } {
  const marginDollar = intrinsicValue - marketPrice;
  const marginPct = marketPrice > 0 ? (marginDollar / marketPrice) * 100 : 0;
  return { marginPct, marginDollar };
}
