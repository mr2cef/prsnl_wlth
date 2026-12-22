import type { QuoteSummaryResult } from "yahoo-finance2/modules/quoteSummary";

import { yahoo } from "./yahoo-client";

type SummaryModule =
  "assetProfile" | "calendarEvents" | "defaultKeyStatistics" | "financialData" | "summaryDetail";

/**
 * The given parts of a ticker's Yahoo summary, null if unavailable (network error,
 * delisted). Data that fails Yahoo's own validation is still usable and returned.
 */
export async function loadQuoteSummary(
  ticker: string,
  modules: SummaryModule[],
): Promise<Partial<QuoteSummaryResult> | null> {
  try {
    return await yahoo.quoteSummary(ticker, { modules });
  } catch (err) {
    // Checked by name: the package does not export the error class
    if (err instanceof Error && err.name === "FailedYahooValidationError" && "result" in err) {
      return (err.result as Partial<QuoteSummaryResult> | undefined) ?? null;
    }
    return null;
  }
}
