import { toMajorUnit } from "./minor-unit";
import type { StockFundamentals, StockQuote } from "./provider";
import { loadQuoteSummary } from "./quote-summary";
import { yahoo } from "./yahoo-client";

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

  return {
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
    sharesOutstanding: toBigInt(result.defaultKeyStatistics?.sharesOutstanding),
    totalDebt: toBigInt(result.financialData?.totalDebt),
    totalCash: toBigInt(result.financialData?.totalCash),
    description: result.assetProfile?.longBusinessSummary ?? null,
    sector: result.assetProfile?.sector ?? null,
    industry: result.assetProfile?.industry ?? null,
  };
}

export const yahooProvider = { getQuote, getFundamentals };
