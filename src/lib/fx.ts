/**
 * Pure conversion utility — no I/O, no side effects.
 *
 * The rates map is keyed by fromCurrency (the stock's native currency),
 * with values representing "1 fromCurrency = rate toCurrency".
 *
 * CRITICAL: Only market value and P&L columns get dual-currency treatment.
 * Do NOT convert avgCost, totalCost, or P&L percentage — those stay in native currency.
 */

/**
 * Convert an amount from one currency to another using a pre-fetched rates map.
 *
 * Returns null if rate is unavailable (callers fall back to native currency display).
 */
export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Map<string, number | null>,
): number | null {
  if (fromCurrency === toCurrency) return amount;
  const rate = rates.get(fromCurrency);
  if (rate === null || rate === undefined) return null;
  return amount * rate;
}
