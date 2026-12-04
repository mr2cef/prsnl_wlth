import { subYears } from "date-fns";

import { apiRoute } from "@/lib/api/handler";
import { DateRangeQuery, TickerParams } from "@/lib/api/schemas";
import { getPriceHistory } from "@/lib/stock/price-history";

export const GET = apiRoute(
  {
    params: TickerParams,
    query: DateRangeQuery,
  },
  async ({ params, query }) => {
    const to = query.to ?? new Date();
    return getPriceHistory(params.ticker, query.from ?? subYears(to, 1), to);
  },
);
