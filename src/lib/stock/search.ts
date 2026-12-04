import { yahoo } from "./yahoo-client";

export interface TickerSearchResult {
  symbol: string;
  name: string;
  exchDisp: string;
  exchange: string;
}

const TRADEABLE_QUOTE_TYPES = new Set(["EQUITY", "ETF", "MUTUALFUND"]);
const MAX_RESULTS = 5;

/** Searches Yahoo for tradeable tickers. Returns [] on failure: the user can still type a ticker. */
export async function searchTickers(query: string): Promise<TickerSearchResult[]> {
  try {
    const result = (await yahoo.search(
      query,
      { quotesCount: 10, newsCount: 0 },
      { validateResult: false },
    )) as { quotes?: Array<Record<string, unknown>> };

    return (result.quotes ?? [])
      .filter(
        (r) =>
          r.isYahooFinance === true &&
          typeof r.quoteType === "string" &&
          TRADEABLE_QUOTE_TYPES.has(r.quoteType),
      )
      .slice(0, MAX_RESULTS)
      .map((r) => ({
        symbol: r.symbol as string,
        name: (r.shortname ?? r.longname ?? r.symbol) as string,
        exchDisp: (r.exchDisp ?? r.exchange) as string,
        exchange: r.exchange as string,
      }));
  } catch {
    return [];
  }
}
