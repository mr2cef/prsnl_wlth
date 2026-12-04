// Minimal type declarations for the finnhub npm package (no @types/finnhub available)
// Only the methods and shapes used in finnhub-provider.ts are typed here.

declare module "finnhub" {
  interface FinnhubQuote {
    /** Current price */
    c: number;
    /** High price of the day */
    h: number;
    /** Low price of the day */
    l: number;
    /** Open price of the day */
    o: number;
    /** Previous close price */
    pc: number;
  }

  interface FinnhubBasicFinancials {
    metric: Record<string, number | null | undefined>;
    series?: Record<string, unknown>;
    symbol?: string;
    metricType?: string;
  }

  type FinnhubCallback<T> = (error: Error | null, data: T) => void;

  class DefaultApi {
    constructor(apiKey: string);
    quote(symbol: string, callback: FinnhubCallback<FinnhubQuote>): void;
    companyBasicFinancials(
      symbol: string,
      metric: string,
      callback: FinnhubCallback<FinnhubBasicFinancials>,
    ): void;
  }

  export { DefaultApi };
}
