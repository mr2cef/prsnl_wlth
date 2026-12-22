import type { StockFundamentals } from "./provider";

type Amounts = Pick<
  StockFundamentals,
  "marketCap" | "revenue" | "freeCashFlow" | "totalDebt" | "totalCash"
>;

interface Reported {
  ebitda: number | null;
  /** Shareholders' equity from the latest balance sheet. */
  equity: number | null;
}

const ratio = (value: number | null, by: number | null) =>
  value != null && by != null && by !== 0 ? value / by : null;

/**
 * Fundamentals in one currency. Yahoo gives the market cap in the listing currency, but
 * the other amounts in the currency the company reports in (Shell in London: GBP and
 * USD), and its P/B and EV/EBITDA divide one by the other. Converts the amounts with
 * `rate` (reporting → listing currency) and computes both ratios from them.
 */
export function inListingCurrency(amounts: Amounts, reported: Reported, rate: number) {
  const convert = (v: bigint | null) => (v == null ? null : BigInt(Math.round(Number(v) * rate)));
  const converted = {
    revenue: convert(amounts.revenue),
    freeCashFlow: convert(amounts.freeCashFlow),
    totalDebt: convert(amounts.totalDebt),
    totalCash: convert(amounts.totalCash),
  };
  const marketCap = amounts.marketCap == null ? null : Number(amounts.marketCap);
  const enterpriseValue =
    marketCap == null
      ? null
      : marketCap + Number(converted.totalDebt ?? 0) - Number(converted.totalCash ?? 0);
  return {
    ...converted,
    pbRatio: ratio(marketCap, reported.equity && reported.equity * rate),
    evEbitda: ratio(enterpriseValue, reported.ebitda && reported.ebitda * rate),
  };
}
