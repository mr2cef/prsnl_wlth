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
// Cut, not refused: the query goes into a LIKE scan of the user table and out to Yahoo
export const SearchQuery = z.object({
  q: z
    .string()
    .trim()
    .default("")
    .transform((q) => q.slice(0, 100)),
});

// ─── Request bodies (shared with src/lib/api-client.ts) ───────────────────────

/** ISO 4217 code, stored uppercase: FX lookups compare it with Yahoo's "USD", "EUR". */
export const CurrencySchema = z
  .string()
  .trim()
  .length(3)
  .transform((s) => s.toUpperCase());

export const CreateDepotSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name too long"),
  description: z.string().max(500).nullable().optional(),
  currency: CurrencySchema.default("EUR"),
  isPublic: z.boolean().default(false),
});

export const UpdateDepotSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  isPublic: z.boolean().optional(),
  currency: CurrencySchema.optional(),
});

const AccessLevel = z.enum(["read", "write"]);
export const AddShareSchema = z.object({
  userId: z.string().min(1),
  accessLevel: AccessLevel.default("read"),
});
export const UpdateShareSchema = z.object({ accessLevel: AccessLevel });

const rate = (min: number, max: number) => z.number().min(min).max(max).nullable().optional();
const years = z.number().int().min(1).max(20).nullable().optional();
export const DcfOverrideSchema = z.object({
  baseFcf: z.number().nullable().optional(),
  growthRate1: rate(-1, 10),
  growthRate2: rate(-1, 10),
  terminalGrowthRate: rate(-1, 1),
  discountRate: rate(0.001, 2),
  stage1Years: years,
  stage2Years: years,
});

export const AddWatchlistEntrySchema = z.object({ ticker: TickerSchema });
export const SetEntryTagsSchema = z.object({ tagIds: z.array(z.string()) });
export const CreateTagSchema = z.object({
  name: z.string().trim().min(1).max(50),
  color: z.string().nullish(),
});
