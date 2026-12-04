import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { getCachedFundamentals, getCachedQuote } from "@/lib/stock/service";

export const GET = apiRoute(
  { params: z.object({ ticker: z.string().trim().min(1) }) },
  async ({ params }) => {
    const [quote, fundamentals] = await Promise.all([
      getCachedQuote(params.ticker),
      getCachedFundamentals(params.ticker),
    ]);
    // null fields are valid: the UI shows N/A
    return { quote, fundamentals };
  },
);
