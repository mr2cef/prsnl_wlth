import { apiRoute } from "@/lib/api/handler";
import { MIN_SEARCH_LENGTH, SearchQuery } from "@/lib/api/schemas";
import { searchTickers } from "@/lib/stock/search";

export const GET = apiRoute({ query: SearchQuery }, async ({ query: { q } }) =>
  q.length < MIN_SEARCH_LENGTH ? [] : searchTickers(q),
);
