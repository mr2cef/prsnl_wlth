"use client";

import { startTransition, useActionState, useState } from "react";

import { FormError, FormSuccess } from "@/components/form-message";
import { SearchDropdown } from "@/components/search-dropdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { MIN_SEARCH_LENGTH } from "@/lib/api/schemas";
import { api, errorMessage, type ShareDto, type UserSearchResult } from "@/lib/api-client";
import { SEARCH_DEBOUNCE_MS, useLoad } from "@/lib/use-load";

/** What the list shows of a share; the settings page loads them on the server. */
export type ShareRow = Pick<ShareDto, "id" | "userId" | "accessLevel"> & {
  user: Pick<ShareDto["user"], "name" | "email">;
};

type ShareChange =
  | { add: UserSearchResult }
  | { setAccess: { userId: string; accessLevel: "read" | "write" } }
  | { remove: ShareRow };

interface SharesState {
  shares: ShareRow[];
  error?: string;
  success?: string;
}

const displayName = (u: { name: string | null; email: string }) => u.name ?? u.email;

export interface DepotShareManagerProps {
  depotId: string;
  isPublic: boolean;
  initialShares: ShareRow[];
}

export function DepotShareManager({ depotId, isPublic, initialShares }: DepotShareManagerProps) {
  const [query, setQuery] = useState("");
  // One change at a time; the list, the message and the busy state come from the last one
  const [{ shares, error, success }, change, pending] = useActionState<SharesState, ShareChange>(
    async ({ shares }, c) => {
      try {
        if ("add" in c) {
          const share = await api.shares.add(depotId, { userId: c.add.id, accessLevel: "read" });
          setQuery("");
          return {
            shares: [...shares, share],
            success: `${displayName(c.add)} added with read access`,
          };
        }
        if ("setAccess" in c) {
          const { userId, accessLevel } = c.setAccess;
          await api.shares.setAccess(depotId, userId, accessLevel);
          return { shares: shares.map((s) => (s.userId === userId ? { ...s, accessLevel } : s)) };
        }
        await api.shares.remove(depotId, c.remove.userId);
        return {
          shares: shares.filter((s) => s.userId !== c.remove.userId),
          success: `${displayName(c.remove.user)} removed from shared access`,
        };
      } catch (err) {
        const fallback =
          "add" in c
            ? "Failed to add share"
            : "setAccess" in c
              ? "Failed to update access level"
              : "Failed to remove share";
        return { shares, error: errorMessage(err, fallback) };
      }
    },
    { shares: initialShares },
  );
  const run = (c: ShareChange) => startTransition(() => change(c));

  const searchable = query.length >= MIN_SEARCH_LENGTH;
  const search = useLoad(searchable ? query : null, (q) => api.users.search(q), SEARCH_DEBOUNCE_MS);
  const sharedUserIds = new Set(shares.map((s) => s.userId));
  const searchResults = (search.data ?? []).filter((u) => !sharedUserIds.has(u.id));

  if (isPublic) {
    return (
      <p className="text-sm text-muted-foreground">
        This depot is already visible to all users. Sharing settings apply when the depot is set to
        private.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* A message belongs to the last change: hidden during the next one and while searching */}
      <FormError message={pending || query ? null : error} />
      <FormSuccess message={pending || query ? null : success} />

      {/* Search input */}
      <div className="relative">
        <Input
          type="text"
          placeholder="Add user by name or email"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={pending}
        />

        {searchable && !pending && (
          <SearchDropdown
            searching={search.loading}
            error={search.error ? errorMessage(search.error, "Search failed") : undefined}
            results={searchResults}
            emptyText="No users found"
            itemKey={(u) => u.id}
            onSelect={(user) => run({ add: user })}
          >
            {(user) => (
              <>
                <span className="text-sm font-medium text-foreground">
                  {user.name ?? "(no name)"}
                </span>
                <span className="text-xs text-muted-foreground">{user.email}</span>
              </>
            )}
          </SearchDropdown>
        )}
      </div>

      {/* Access level hint */}
      <p className="text-xs text-muted-foreground">
        read = view only, write = can add transactions
      </p>

      {/* Current shares list */}
      {shares.length > 0 && (
        <>
          <Separator />
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Shared with
          </p>
          <ul className="space-y-2">
            {shares.map((share) => (
              <li
                key={share.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {share.user.name ?? "(no name)"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{share.user.email}</p>
                </div>
                <select
                  className="shrink-0 rounded border border-border bg-secondary px-2 py-1 text-xs text-foreground"
                  value={share.accessLevel}
                  title="Write access: can add transactions to this depot"
                  disabled={pending}
                  onChange={(e) =>
                    run({
                      setAccess: {
                        userId: share.userId,
                        accessLevel: e.target.value === "write" ? "write" : "read",
                      },
                    })
                  }
                >
                  <option value="read">read</option>
                  <option value="write">write</option>
                </select>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-xs text-destructive hover:text-destructive"
                  disabled={pending}
                  onClick={() => run({ remove: share })}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}

      {shares.length === 0 && (
        <p className="text-sm text-muted-foreground">No users have access to this depot yet.</p>
      )}
    </div>
  );
}
