export interface StockQuote {
  ticker: string;
  price: number | null;
  currency: string | null;
  name: string | null;
  exchange: string | null;
  marketState: string | null; // "REGULAR" | "PRE" | "POST" | "CLOSED"
}

export interface StockFundamentals {
  ticker: string;
  peRatio: number | null;
  pbRatio: number | null;
  evEbitda: number | null;
  debtEquity: number | null;
  dividendYield: number | null;
  eps: number | null;
  revenue: bigint | null;
  freeCashFlow: bigint | null;
  marketCap: bigint | null;
  sharesOutstanding: bigint | null;
  totalDebt: bigint | null;
  totalCash: bigint | null;
  description: string | null;
  sector: string | null;
  industry: string | null;
}

export interface StockProvider {
  getQuote(ticker: string): Promise<StockQuote | null>;
  getFundamentals(ticker: string): Promise<StockFundamentals | null>;
}
