import { apiRoute } from "@/lib/api/handler";
import { TickerParams } from "@/lib/api/schemas";
import { getCachedFundamentals, getCachedQuote } from "@/lib/stock/service";

export const GET = apiRoute({ params: TickerParams }, async ({ params }) => {
  const [quote, fundamentals] = await Promise.all([
    getCachedQuote(params.ticker),
    getCachedFundamentals(params.ticker),
  ]);
  // null fields are valid: the UI shows N/A
  return { quote, fundamentals };
});
