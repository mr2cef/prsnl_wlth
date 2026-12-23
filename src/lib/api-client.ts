/**
 * Typed client for the app's API routes. Client components call these functions
 * instead of `fetch`. Request types come from the same Zod schemas the routes use.
 * Failed requests throw an `ApiError` carrying the server's `{ error, details }`.
 */
import { toast } from "sonner";
import type { z } from "zod";

import type { DepotShare, Prisma, Transaction } from "@/generated/prisma/client";
import type {
  AddShareSchema,
  BackupSettingsSchema,
  ConfirmPasswordSchema,
  CreateDepotSchema,
  CreateTagSchema,
  DcfOverrideSchema,
  RestoreBackupSchema,
  UpdateDepotSchema,
} from "@/lib/api/schemas";
import type { BackupOverview, listBackups } from "@/lib/backup/service";
import type { DepotPerformance } from "@/lib/depot-kpis";
import type { PriceHistory } from "@/lib/stock/price-history";
import type { StockFundamentals, StockQuote } from "@/lib/stock/provider";
import type { TickerSearchResult } from "@/lib/stock/search";
import type { TransactionInputSchema, TransactionUpdateSchema } from "@/lib/transactions";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

/** The JSON shape of a server value: dates and Decimals arrive as strings. */
export type Serialized<T> = T extends Date | Prisma.Decimal | bigint
  ? string
  : T extends (infer U)[]
    ? Serialized<U>[]
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

export type DepotDto = Serialized<Prisma.DepotModel>;
export type TransactionDto = Serialized<Transaction>;
export type ShareDto = Serialized<DepotShare> & {
  user: { id: string; name: string; email: string };
};
export type UserSearchResult = { id: string; name: string; email: string };
export type TagDto = { id: string; name: string; color: string | null };
export type WatchlistEntryDto = {
  id: string;
  ticker: string;
  name: string | null;
  currency: string | null;
};
export type BackupDto = Awaited<ReturnType<typeof listBackups>>[number];
export type StockDto = {
  quote: StockQuote | null;
  fundamentals: Serialized<StockFundamentals> | null;
};

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(path: string, { method = "GET", body, signal }: RequestOptions = {}) {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      signal,
      ...(body !== undefined && {
        // The browser sets the type of form data itself, with its boundary
        ...(!(body instanceof FormData) && { headers: { "Content-Type": "application/json" } }),
        body: body instanceof FormData ? body : JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "Network error. Please check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = data as { error?: string; details?: unknown } | null;
    throw new ApiError(
      res.status,
      error?.error ?? `Request failed (${res.status})`,
      error?.details,
    );
  }
  return data as T;
}

const enc = encodeURIComponent;

function query(params: Record<string, string | undefined>): string {
  const defined = Object.entries(params).filter((e): e is [string, string] => e[1] != null);
  return defined.length > 0 ? `?${new URLSearchParams(defined)}` : "";
}

type DateRange = { from?: string; to?: string };

export const api = {
  depots: {
    create: (body: z.input<typeof CreateDepotSchema>) =>
      request<DepotDto>("/depots", { method: "POST", body }),
    update: (id: string, body: z.input<typeof UpdateDepotSchema>) =>
      request<DepotDto>(`/depots/${enc(id)}`, { method: "PATCH", body }),
    remove: (id: string) => request<void>(`/depots/${enc(id)}`, { method: "DELETE" }),
    refresh: (id: string) =>
      request<{ retryAfterMs: number }>(`/depots/${enc(id)}/refresh`, { method: "POST" }),
    performance: (id: string, range: DateRange = {}) =>
      request<DepotPerformance>(`/depots/${enc(id)}/performance${query(range)}`),
  },

  transactions: {
    list: (depotId: string) => request<TransactionDto[]>(`/depots/${enc(depotId)}/transactions`),
    create: (depotId: string, body: z.input<typeof TransactionInputSchema>) =>
      request<TransactionDto>(`/depots/${enc(depotId)}/transactions`, { method: "POST", body }),
    createMany: (depotId: string, rows: z.input<typeof TransactionInputSchema>[]) =>
      request<{ created: number }>(`/depots/${enc(depotId)}/transactions/bulk`, {
        method: "POST",
        body: { rows },
      }),
    update: (depotId: string, txnId: string, body: z.input<typeof TransactionUpdateSchema>) =>
      request<TransactionDto>(`/depots/${enc(depotId)}/transactions/${enc(txnId)}`, {
        method: "PUT",
        body,
      }),
    remove: (depotId: string, txnId: string) =>
      request<void>(`/depots/${enc(depotId)}/transactions/${enc(txnId)}`, { method: "DELETE" }),
  },

  shares: {
    add: (depotId: string, body: z.input<typeof AddShareSchema>) =>
      request<ShareDto>(`/depots/${enc(depotId)}/shares`, { method: "POST", body }),
    setAccess: (depotId: string, userId: string, accessLevel: "read" | "write") =>
      request<ShareDto>(`/depots/${enc(depotId)}/shares/${enc(userId)}`, {
        method: "PATCH",
        body: { accessLevel },
      }),
    remove: (depotId: string, userId: string) =>
      request<void>(`/depots/${enc(depotId)}/shares/${enc(userId)}`, { method: "DELETE" }),
  },

  stocks: {
    get: (ticker: string) => request<StockDto>(`/stocks/${enc(ticker)}`),
    search: (q: string, signal?: AbortSignal) =>
      request<TickerSearchResult[]>(`/stocks/search${query({ q })}`, { signal }),
    priceHistory: (ticker: string, range: DateRange = {}) =>
      request<PriceHistory>(`/stocks/${enc(ticker)}/price-history${query(range)}`),
  },

  users: {
    search: (q: string) => request<UserSearchResult[]>(`/users/search${query({ q })}`),
  },

  watchlist: {
    add: (ticker: string) =>
      request<WatchlistEntryDto>("/watchlist/entries", { method: "POST", body: { ticker } }),
    remove: (entryId: string) =>
      request<void>(`/watchlist/entries/${enc(entryId)}`, { method: "DELETE" }),
    setTags: (entryId: string, tagIds: string[]) =>
      request<void>(`/watchlist/entries/${enc(entryId)}/tags`, { method: "PUT", body: { tagIds } }),
    createTag: (body: z.input<typeof CreateTagSchema>) =>
      request<TagDto>("/watchlist/tags", { method: "POST", body }),
  },

  dcf: {
    save: (ticker: string, body: z.input<typeof DcfOverrideSchema>) =>
      request<{ ok: true }>(`/dcf/${enc(ticker)}`, { method: "PUT", body }),
    reset: (ticker: string) => request<void>(`/dcf/${enc(ticker)}`, { method: "DELETE" }),
  },

  dividends: {
    refresh: () => request<{ retryAfterMs: number }>("/dividends/refresh", { method: "POST" }),
  },

  admin: {
    confirmation: () => request<{ confirmed: boolean }>("/admin/confirm"),
    confirm: (body: z.input<typeof ConfirmPasswordSchema>) =>
      request<void>("/admin/confirm", { method: "POST", body }),
  },

  backups: {
    save: (body: z.input<typeof BackupSettingsSchema>) =>
      request<BackupOverview>("/admin/backups/settings", { method: "PUT", body }),
    test: (body: z.input<typeof BackupSettingsSchema>) =>
      request<void>("/admin/backups/test", { method: "POST", body }),
    list: () => request<BackupDto[]>("/admin/backups/files"),
    create: () => request<void>("/admin/backups/files", { method: "POST" }),
    remove: (name: string) =>
      request<void>(`/admin/backups/files/${enc(name)}`, { method: "DELETE" }),
    downloadUrl: (name: string) => `/api/admin/backups/files/${enc(name)}`,
    restore: (body: z.input<typeof RestoreBackupSchema>) =>
      request<void>("/admin/backups/restore", { method: "POST", body }),
    restoreFile: (body: FormData) =>
      request<void>("/admin/backups/upload", { method: "POST", body }),
  },

  health: () => request<{ status: string }>("/health"),
};

/** Message for an error caught from an `api` call: the server's message, else the fallback. */
export function errorMessage(error: unknown, fallback = "Something went wrong"): string {
  return error instanceof ApiError && error.message ? error.message : fallback;
}

/** A text field of a submitted form, "" if missing. */
export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Calls `fn` every `intervalMs` until `done(result)` is true, for at most `attempts`
 * tries. Resolves with the final result, or null if it never got there. Errors
 * count as a failed attempt.
 */
export async function pollUntil<T>(
  fn: () => Promise<T>,
  done: (value: T) => boolean,
  {
    intervalMs = 500,
    attempts = 20,
    signal,
  }: { intervalMs?: number; attempts?: number; signal?: AbortSignal } = {},
): Promise<T | null> {
  for (let i = 0; i < attempts && !signal?.aborted; i++) {
    try {
      const value = await fn();
      if (done(value)) return value;
    } catch {
      // Not ready yet or a network hiccup: try again
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return null;
}

/** Shows a failed action as an error toast; for actions whose UI has no error slot. */
export function toastError(err: unknown, fallback: string): void {
  toast.error(errorMessage(err, fallback));
}
