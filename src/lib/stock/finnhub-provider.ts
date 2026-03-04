import { DefaultApi } from 'finnhub';
import type { StockFundamentals, StockProvider, StockQuote } from './provider';

const apiKey = process.env.FINNHUB_API_KEY ?? '';

// Lazy-initialise the client — if apiKey is empty both methods return null immediately
let _client: DefaultApi | null = null;

function getClient(): DefaultApi | null {
  if (!apiKey) return null;
  if (!_client) {
    _client = new DefaultApi(apiKey);
  }
  return _client;
}

async function getQuote(ticker: string): Promise<StockQuote | null> {
  const client = getClient();
  if (!client) return null;

  return new Promise((resolve) => {
    client.quote(ticker, (error, data) => {
      if (error || !data || data.c === 0) {
        // Finnhub returns c=0 for not-found tickers
        resolve(null);
        return;
      }
      resolve({
        ticker,
        price: data.c ?? null,
        // Finnhub quote endpoint does not return currency, name, or exchange
        currency: null,
        name: null,
        exchange: null,
        marketState: null,
      });
    });
  });
}

async function getFundamentals(
  ticker: string
): Promise<StockFundamentals | null> {
  const client = getClient();
  if (!client) return null;

  return new Promise((resolve) => {
    client.companyBasicFinancials(ticker, 'all', (error, data) => {
      if (error || !data?.metric) {
        resolve(null);
        return;
      }

      const m = data.metric;
      const toBigInt = (value: number | null | undefined): bigint | null => {
        if (value == null) return null;
        return BigInt(Math.round(value));
      };

      // Approximate D/E ratio from totalDebt / totalEquity
      const debtToEquity =
        m.totalDebt != null &&
        m.totalEquityAnnual != null &&
        m.totalEquityAnnual !== 0
          ? m.totalDebt / m.totalEquityAnnual
          : null;

      // Finnhub reports revenue/FCF in per-share * shares-outstanding (millions)
      const sharesM =
        m.shareOutstanding != null ? m.shareOutstanding * 1_000_000 : null;

      resolve({
        ticker,
        peRatio: m.peBasicExclExtraTTM ?? null,
        pbRatio: m.pbAnnual ?? null,
        evEbitda: m.evEbitdaTTM ?? null,
        debtEquity: debtToEquity,
        dividendYield: m.dividendYieldIndicatedAnnual ?? null,
        eps: m.epsBasicExclExtraItemsTTM ?? null,
        revenue: toBigInt(
          m.revenuePerShareTTM != null && sharesM != null
            ? m.revenuePerShareTTM * sharesM
            : null
        ),
        freeCashFlow: toBigInt(
          m.freeCashFlowTTM != null && sharesM != null
            ? m.freeCashFlowTTM * sharesM
            : null
        ),
        marketCap: toBigInt(
          m.marketCapitalization != null
            ? m.marketCapitalization * 1_000_000
            : null
        ),
        sharesOutstanding: toBigInt(sharesM),
        totalDebt: toBigInt(
          m.totalDebt != null ? m.totalDebt * 1_000_000 : null
        ),
        totalCash: toBigInt(
          m.cashAndEquivalentsAnnual != null
            ? m.cashAndEquivalentsAnnual * 1_000_000
            : null
        ),
        description: null, // Finnhub does not provide a company description
        sector: null,     // Finnhub companyBasicFinancials does not provide sector
        industry: null,   // Finnhub companyBasicFinancials does not provide industry
      });
    });
  });
}

export const finnhubProvider: StockProvider = { getQuote, getFundamentals };
