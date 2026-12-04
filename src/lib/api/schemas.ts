import { z } from "zod";

/** Trimmed, uppercase ticker symbol. */
export const TickerSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .transform((s) => s.toUpperCase());

export const IdParams = z.object({ id: z.string() });
export const TickerParams = z.object({ ticker: TickerSchema });

export const DateRangeQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

/** Search queries shorter than this return no results. */
export const MIN_SEARCH_LENGTH = 2;
export const SearchQuery = z.object({ q: z.string().trim().default("") });
