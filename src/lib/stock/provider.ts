export interface StockQuote {
  ticker: string;
  price: number | null;
  currency: string | null;
  name: string | null;
  exchange: string | null;
  marketState: string | null; // "REGULAR" | "PRE" | "POST" | "CLOSED"
}

/** Amounts in the listing currency (major unit), also if the company reports in another. */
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
