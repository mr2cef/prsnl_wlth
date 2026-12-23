import { subDays } from "date-fns";

import { inListingCurrency } from "./listing-currency";
import { majorCurrency, toMajorUnit } from "./minor-unit";
import type { StockFundamentals, StockQuote } from "./provider";
import { loadQuoteSummary } from "./quote-summary";
import { yahoo } from "./yahoo-client";

/** Enough for the latest quarter, also of companies that report twice a year. */
const BALANCE_SHEET_DAYS = 550;

async function getQuote(ticker: string): Promise<StockQuote | null> {
  try {
    const result = await yahoo.quote(ticker);
    return {
      ticker,
      ...toMajorUnit(result?.regularMarketPrice ?? null, result?.currency ?? null),
      name: result?.displayName ?? result?.shortName ?? null,
      exchange: result?.fullExchangeName ?? result?.exchange ?? null,
      marketState: result?.marketState ?? null,
    };
  } catch {
    return null;
  }
}

/** Shareholders' equity from the latest quarterly balance sheet, in the reporting currency. */
async function latestEquity(ticker: string): Promise<number | null> {
  try {
    const quarters = await yahoo.fundamentalsTimeSeries(ticker, {
      period1: subDays(new Date(), BALANCE_SHEET_DAYS),
      module: "balance-sheet",
      type: "quarterly",
    });
    const equities = quarters.map((q) => ("stockholdersEquity" in q ? q.stockholdersEquity : null));
    return equities.findLast((e) => e != null) ?? null;
  } catch {
    return null;
  }
}

/**
 * Fundamentals with all amounts in the listing currency. Null if Yahoo has none, or no FX
 * rate for a company that reports in another currency: unconverted amounts would be wrong.
 */
async function getFundamentals(ticker: string): Promise<StockFundamentals | null> {
  const result = await loadQuoteSummary(ticker, [
    "financialData",
    "defaultKeyStatistics",
    "summaryDetail",
    "assetProfile",
  ]);
  if (!result) return null;

  const toBigInt = (value: number | null | undefined): bigint | null => {
    if (value == null) return null;
    return BigInt(Math.round(value));
  };

  const fundamentals: StockFundamentals = {
    ticker,
    peRatio: result.summaryDetail?.trailingPE ?? null,
    pbRatio: result.defaultKeyStatistics?.priceToBook ?? null,
    evEbitda: result.defaultKeyStatistics?.enterpriseToEbitda ?? null,
    debtEquity: result.financialData?.debtToEquity ?? null,
    dividendYield: result.summaryDetail?.dividendYield ?? null,
    eps: result.defaultKeyStatistics?.trailingEps ?? null,
    revenue: toBigInt(result.financialData?.totalRevenue),
    freeCashFlow: toBigInt(result.financialData?.freeCashflow),
    marketCap: toBigInt(result.summaryDetail?.marketCap),
    // All share classes, like market cap and cash flow; sharesOutstanding is the listed one only
    sharesOutstanding: toBigInt(
      result.defaultKeyStatistics?.impliedSharesOutstanding ??
        result.defaultKeyStatistics?.sharesOutstanding,
    ),
    totalDebt: toBigInt(result.financialData?.totalDebt),
    totalCash: toBigInt(result.financialData?.totalCash),
    description: result.assetProfile?.longBusinessSummary ?? null,
    sector: result.assetProfile?.sector ?? null,
    industry: result.assetProfile?.industry ?? null,
  };

  // Yahoo's ratios are right when price and balance sheet share one currency and unit
  const quoted = result.summaryDetail?.currency;
  const reporting = result.financialData?.financialCurrency;
  if (!quoted || !reporting || quoted === reporting) return fundamentals;

  const [rate, equity] = await Promise.all([
    currentRate(majorCurrency(reporting), majorCurrency(quoted)),
    latestEquity(ticker),
  ]);
  if (rate == null) return null;
  const ebitda = result.financialData?.ebitda ?? null;
  return { ...fundamentals, ...inListingCurrency(fundamentals, { ebitda, equity }, rate) };
}

async function currentRate(from: string, to: string): Promise<number | null> {
  if (from === to) return 1;
  return (await getQuote(`${from}${to}=X`))?.price ?? null;
}

export const yahooProvider = { getQuote, getFundamentals };
