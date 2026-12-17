"use client";

import { useState } from "react";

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

export interface DepotShareManagerProps {
  depotId: string;
  isPublic: boolean;
  initialShares: ShareRow[];
}

export function DepotShareManager({ depotId, isPublic, initialShares }: DepotShareManagerProps) {
  const [shares, setShares] = useState(initialShares);
  const [query, setQuery] = useState("");
  const [isAdding, setIsAdding] = useState<string | null>(null); // userId being added
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const searchable = query.length >= MIN_SEARCH_LENGTH;
  const search = useLoad(searchable ? query : null, (q) => api.users.search(q), SEARCH_DEBOUNCE_MS);
  const sharedUserIds = new Set(shares.map((s) => s.userId));
  const searchResults = (search.data ?? []).filter((u) => !sharedUserIds.has(u.id));

  /** Runs a share change and reports a failure in the error line. */
  async function mutate(action: () => Promise<void>, fallback: string) {
    setError(null);
    setSuccess(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, fallback));
    }
  }

  async function handleAddShare(user: UserSearchResult) {
    setIsAdding(user.id);
    await mutate(async () => {
      const share = await api.shares.add(depotId, { userId: user.id, accessLevel: "read" });
      setShares((prev) => [...prev, share]);
      setQuery("");
      setSuccess(`${user.name ?? user.email} added with read access`);
    }, "Failed to add share");
    setIsAdding(null);
  }

  function handleUpdateAccessLevel(userId: string, accessLevel: "read" | "write") {
    return mutate(async () => {
      await api.shares.setAccess(depotId, userId, accessLevel);
      setShares((prev) => prev.map((s) => (s.userId === userId ? { ...s, accessLevel } : s)));
    }, "Failed to update access level");
  }

  function handleRemoveShare(userId: string, userName: string) {
    return mutate(async () => {
      await api.shares.remove(depotId, userId);
      setShares((prev) => prev.filter((s) => s.userId !== userId));
      setSuccess(`${userName} removed from shared access`);
    }, "Failed to remove share");
  }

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
      <FormError message={error} />
      <FormSuccess message={success} />

      {/* Search input */}
      <div className="relative">
        <Input
          type="text"
          placeholder="Add user by name or email"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setError(null);
            setSuccess(null);
          }}
          disabled={isAdding !== null}
        />

        {searchable && (
          <SearchDropdown
            searching={search.loading}
            error={search.error ? errorMessage(search.error, "Search failed") : undefined}
            results={searchResults}
            emptyText="No users found"
            itemKey={(u) => u.id}
            onSelect={handleAddShare}
            disabled={(u) => isAdding === u.id}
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
                  onChange={(e) =>
                    handleUpdateAccessLevel(
                      share.userId,
                      e.target.value === "write" ? "write" : "read",
                    )
                  }
                >
                  <option value="read">read</option>
                  <option value="write">write</option>
                </select>
                <Button
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-xs text-destructive hover:text-destructive"
                  onClick={() =>
                    handleRemoveShare(share.userId, share.user.name ?? share.user.email)
                  }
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
