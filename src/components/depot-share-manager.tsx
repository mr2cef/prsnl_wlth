"use client";

import { useState, useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { MIN_SEARCH_LENGTH } from "@/lib/api/schemas";
import { api, errorMessage, type ShareDto, type UserSearchResult } from "@/lib/api-client";

export interface DepotShareManagerProps {
  depotId: string;
  isPublic: boolean;
}

export function DepotShareManager({ depotId, isPublic }: DepotShareManagerProps) {
  const [shares, setShares] = useState<ShareDto[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; users: UserSearchResult[] } | null>(null);
  const [isAdding, setIsAdding] = useState<string | null>(null); // userId being added
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    api.shares
      .list(depotId)
      .then(setShares)
      .catch((err: unknown) => setError(errorMessage(err, "Failed to load shares")));
  }, [depotId]);

  const searchable = query.length >= MIN_SEARCH_LENGTH;
  useEffect(() => {
    if (!searchable) return;
    let stale = false; // a newer query replaced this one
    const timer = setTimeout(() => {
      api.users
        .search(query)
        .catch(() => [])
        .then((users) => {
          if (!stale) setResults({ query, users });
        });
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [query, searchable]);

  const isSearching = searchable && results?.query !== query;
  const sharedUserIds = new Set(shares.map((s) => s.userId));
  const searchResults =
    searchable && results?.query === query
      ? results.users.filter((u) => !sharedUserIds.has(u.id))
      : [];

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
      {error && (
        <div className="rounded-md border border-destructive/20 bg-destructive/10 px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}
      {success && (
        <div className="rounded-md border border-green-500/20 bg-green-500/10 px-4 py-3">
          <p className="text-sm text-green-500">{success}</p>
        </div>
      )}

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

        {/* Search results dropdown */}
        {query.length >= 2 && (
          <div className="absolute z-10 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
            {isSearching ? (
              <div className="px-4 py-3 text-sm text-muted-foreground">Searching...</div>
            ) : searchResults.length === 0 ? (
              <div className="px-4 py-3 text-sm text-muted-foreground">No users found</div>
            ) : (
              <ul>
                {searchResults.map((user) => (
                  <li key={user.id}>
                    <button
                      type="button"
                      className="flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-accent/50 disabled:opacity-50"
                      onClick={() => handleAddShare(user)}
                      disabled={isAdding === user.id}
                    >
                      <span className="text-sm font-medium text-foreground">
                        {user.name ?? "(no name)"}
                      </span>
                      <span className="text-xs text-muted-foreground">{user.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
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
