import YahooFinance from 'yahoo-finance2';
import type { StockFundamentals, StockProvider, StockQuote } from './provider';

// Instantiate once — the v3 API is instance-based
const yf = new YahooFinance();

async function getQuote(ticker: string): Promise<StockQuote | null> {
  try {
    const result = await yf.quote(ticker);
    return {
      ticker,
      price: result?.regularMarketPrice ?? null,
      currency: result?.currency ?? null,
      name: result?.displayName ?? result?.shortName ?? null,
      exchange: result?.fullExchangeName ?? result?.exchange ?? null,
      marketState: result?.marketState ?? null,
    };
  } catch {
    return null;
  }
}

async function getFundamentals(
  ticker: string
): Promise<StockFundamentals | null> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let result: any = null;

  try {
    result = await yf.quoteSummary(ticker, {
      modules: ['financialData', 'defaultKeyStatistics', 'summaryDetail', 'assetProfile'],
    });
  } catch (err) {
    // FailedYahooValidationError has partial data in .result — still usable
    // We check by name because there's no direct package export for instanceof
    if (
      err instanceof Error &&
      err.name === 'FailedYahooValidationError' &&
      'result' in err
    ) {
      result = (err as Error & { result: unknown }).result;
    } else {
      // Network error, delisted ticker, or other unrecoverable error
      return null;
    }
  }

  if (!result) return null;

  const toBigInt = (value: number | null | undefined): bigint | null => {
    if (value == null) return null;
    return BigInt(Math.round(value));
  };

  return {
    ticker,
    peRatio: result?.summaryDetail?.trailingPE ?? null,
    pbRatio: result?.defaultKeyStatistics?.priceToBook ?? null,
    evEbitda: result?.defaultKeyStatistics?.enterpriseToEbitda ?? null,
    debtEquity: result?.financialData?.debtToEquity ?? null,
    dividendYield: result?.summaryDetail?.dividendYield ?? null,
    eps: result?.defaultKeyStatistics?.trailingEps ?? null,
    revenue: toBigInt(result?.financialData?.totalRevenue),
    freeCashFlow: toBigInt(result?.financialData?.freeCashflow),
    marketCap: toBigInt(result?.summaryDetail?.marketCap),
    sharesOutstanding: toBigInt(
      result?.defaultKeyStatistics?.sharesOutstanding
    ),
    totalDebt: toBigInt(result?.financialData?.totalDebt),
    totalCash: toBigInt(result?.financialData?.totalCash),
    description: result?.assetProfile?.longBusinessSummary ?? null,
    sector: result?.assetProfile?.sector ?? null,
    industry: result?.assetProfile?.industry ?? null,
  };
}

export const yahooProvider: StockProvider = { getQuote, getFundamentals };
