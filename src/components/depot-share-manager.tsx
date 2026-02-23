"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

interface ShareEntry {
  id: string;
  userId: string;
  accessLevel: string;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

interface UserResult {
  id: string;
  name: string;
  email: string;
}

export interface DepotShareManagerProps {
  depotId: string;
  isPublic: boolean;
}

export function DepotShareManager({ depotId, isPublic }: DepotShareManagerProps) {
  const [shares, setShares] = useState<ShareEntry[]>([]);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isAdding, setIsAdding] = useState<string | null>(null); // userId being added
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch existing shares on mount
  useEffect(() => {
    fetch(`/api/depots/${depotId}/shares`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load shares");
        return r.json();
      })
      .then((data: ShareEntry[]) => setShares(data))
      .catch((err: Error) => setError(err.message));
  }, [depotId]);

  // Debounced user search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    debounceRef.current = setTimeout(() => {
      fetch(`/api/users/search?q=${encodeURIComponent(query)}`)
        .then((r) => {
          if (!r.ok) throw new Error("Search failed");
          return r.json();
        })
        .then((data: UserResult[]) => {
          // Filter out users already in shares
          const sharedUserIds = new Set(shares.map((s) => s.userId));
          setSearchResults(data.filter((u) => !sharedUserIds.has(u.id)));
          setIsSearching(false);
        })
        .catch(() => {
          setIsSearching(false);
        });
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, shares]);

  async function handleAddShare(user: UserResult) {
    setIsAdding(user.id);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/depots/${depotId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, accessLevel: "read" }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Failed to add share");
        return;
      }

      const newShare: ShareEntry = await response.json();
      setShares((prev) => [...prev, newShare]);
      setQuery("");
      setSearchResults([]);
      setSuccess(`${user.name ?? user.email} added with read access`);
    } catch {
      setError("Failed to add share");
    } finally {
      setIsAdding(null);
    }
  }

  async function handleUpdateAccessLevel(userId: string, accessLevel: string) {
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/depots/${depotId}/shares/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessLevel }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Failed to update access level");
        return;
      }

      setShares((prev) =>
        prev.map((s) => (s.userId === userId ? { ...s, accessLevel } : s))
      );
    } catch {
      setError("Failed to update access level");
    }
  }

  async function handleRemoveShare(userId: string, userName: string) {
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(`/api/depots/${depotId}/shares/${userId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "Failed to remove share");
        return;
      }

      setShares((prev) => prev.filter((s) => s.userId !== userId));
      setSuccess(`${userName} removed from shared access`);
    } catch {
      setError("Failed to remove share");
    }
  }

  if (isPublic) {
    return (
      <p className="text-sm text-muted-foreground">
        This depot is already visible to all users. Sharing settings apply when
        the depot is set to private.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}
      {success && (
        <div className="rounded-md bg-green-500/10 border border-green-500/20 px-4 py-3">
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
              <div className="px-4 py-3 text-sm text-muted-foreground">
                Searching...
              </div>
            ) : searchResults.length === 0 ? (
              <div className="px-4 py-3 text-sm text-muted-foreground">
                No users found
              </div>
            ) : (
              <ul>
                {searchResults.map((user) => (
                  <li key={user.id}>
                    <button
                      type="button"
                      className="w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors flex flex-col gap-0.5 disabled:opacity-50"
                      onClick={() => handleAddShare(user)}
                      disabled={isAdding === user.id}
                    >
                      <span className="text-sm font-medium text-foreground">
                        {user.name ?? "(no name)"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {user.email}
                      </span>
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
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Shared with
          </p>
          <ul className="space-y-2">
            {shares.map((share) => (
              <li
                key={share.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">
                    {share.user.name ?? "(no name)"}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {share.user.email}
                  </p>
                </div>
                <select
                  className="text-xs bg-secondary border border-border rounded px-2 py-1 text-foreground shrink-0"
                  value={share.accessLevel}
                  title="Write access: can add transactions to this depot"
                  onChange={(e) =>
                    handleUpdateAccessLevel(share.userId, e.target.value)
                  }
                >
                  <option value="read">read</option>
                  <option value="write">write</option>
                </select>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-destructive hover:text-destructive shrink-0"
                  onClick={() =>
                    handleRemoveShare(
                      share.userId,
                      share.user.name ?? share.user.email
                    )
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
        <p className="text-sm text-muted-foreground">
          No users have access to this depot yet.
        </p>
      )}
    </div>
  );
}
