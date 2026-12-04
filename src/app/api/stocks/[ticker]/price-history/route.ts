import { subYears } from "date-fns";
import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { getPriceHistory } from "@/lib/stock/price-history";

export const GET = apiRoute(
  {
    params: z.object({ ticker: z.string().transform((s) => s.toUpperCase()) }),
    query: z.object({
      from: z.coerce.date().optional(),
      to: z.coerce.date().optional(),
    }),
  },
  async ({ params, query }) => {
    const to = query.to ?? new Date();
    return getPriceHistory(params.ticker, query.from ?? subYears(to, 1), to);
  },
);
