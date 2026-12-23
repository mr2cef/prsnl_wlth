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

export const ConfirmPasswordSchema = z.object({ password: z.string().min(1).max(200) });

/** S3 connection, schedule and encryption of the backups. Secrets left empty keep the saved ones. */
export const BackupSettingsSchema = z.object({
  endpoint: z
    .url({ protocol: /^https?$/, error: "Endpoint must start with https:// or http://" })
    .transform((url) => url.replace(/\/+$/, "")),
  region: z.string().trim().min(1, "Region is missing"),
  bucket: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "Not a valid bucket name"),
  folder: z
    .string()
    .trim()
    .regex(/^[\w-]+(\/[\w-]+)*$/, "Folder may only contain letters, digits, - and _"),
  accessKeyId: z.string().trim().min(1, "Access key is missing"),
  secretAccessKey: z.string().trim(),
  /** endpoint/bucket/key instead of bucket.endpoint/key */
  pathStyle: z.boolean(),
  enabled: z.boolean(),
  intervalDays: z.number().int().min(1).max(7),
  hour: z.number().int().min(0).max(23),
  /** 0 keeps every backup */
  keep: z.number().int().min(0).max(999),
  encrypt: z.boolean(),
  password: z.string().refine((v) => v === "" || v.length >= 12, "Password needs 12 characters"),
});

/** `depot-2026-12-24T02-30-05Z.db.gz`, with `.enc` if encrypted. Sorts by time. */
export const BACKUP_NAME = /^depot-(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)Z\.db\.gz(\.enc)?$/;
export const BackupParams = z.object({ name: z.string().regex(BACKUP_NAME) });
/** Without a password the saved one is used. */
export const RestoreBackupSchema = BackupParams.extend({ password: z.string().optional() });
