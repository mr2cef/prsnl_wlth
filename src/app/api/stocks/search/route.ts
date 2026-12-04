import { z } from "zod";

import { apiRoute } from "@/lib/api/handler";
import { searchTickers } from "@/lib/stock/search";

const MIN_QUERY_LENGTH = 2;

export const GET = apiRoute(
  { query: z.object({ q: z.string().default("") }) },
  async ({ query: { q } }) => (q.length < MIN_QUERY_LENGTH ? [] : searchTickers(q)),
);
