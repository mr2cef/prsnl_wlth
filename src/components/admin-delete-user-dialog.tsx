"use client";

import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminDeleteUser, adminGetUserDataCounts } from "@/lib/actions/admin";

interface DeleteTarget {
  id: string;
  name: string;
}

interface AdminDeleteUserDialogProps {
  user: DeleteTarget | null;
  onClose: () => void;
}

interface DataCounts {
  depotCount: number;
  transactionCount: number;
  watchlistCount: number;
}

export function AdminDeleteUserDialog({
  user,
  onClose,
}: AdminDeleteUserDialogProps) {
  const [confirmName, setConfirmName] = useState("");
  const [counts, setCounts] = useState<DataCounts | null>(null);
  const [isLoadingCounts, setIsLoadingCounts] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOpen = user !== null;

  useEffect(() => {
    if (!user) {
      // Reset state when dialog closes
      setConfirmName("");
      setCounts(null);
      setError(null);
      setIsDeleting(false);
      return;
    }

    // Fetch counts when dialog opens
    setIsLoadingCounts(true);
    setCounts(null);
    setError(null);
    adminGetUserDataCounts(user.id)
      .then((data) => setCounts(data))
      .catch(() => setCounts({ depotCount: 0, transactionCount: 0, watchlistCount: 0 }))
      .finally(() => setIsLoadingCounts(false));
  }, [user]);

  async function handleDelete() {
    if (!user) return;
    setError(null);
    setIsDeleting(true);
    try {
      await adminDeleteUser(user.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
      setIsDeleting(false);
    }
  }

  function plural(count: number, singular: string, plural: string) {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  const canDelete = confirmName === user?.name && !isDeleting;

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete user &ldquo;{user?.name}&rdquo;?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-3">
              <span>This action is permanent and cannot be undone.</span>
              {isLoadingCounts ? (
                <span className="text-muted-foreground">Loading data counts...</span>
              ) : counts ? (
                <span>
                  This will permanently delete{" "}
                  <strong>{plural(counts.depotCount, "depot", "depots")}</strong>,{" "}
                  <strong>
                    {plural(counts.transactionCount, "transaction", "transactions")}
                  </strong>
                  , and{" "}
                  <strong>
                    {plural(counts.watchlistCount, "watchlist entry", "watchlist entries")}
                  </strong>
                  .
                </span>
              ) : null}
              <div className="flex flex-col gap-2 pt-1">
                <Label htmlFor="confirm-name" className="text-foreground">
                  Type <strong>{user?.name}</strong> to confirm:
                </Label>
                <Input
                  id="confirm-name"
                  value={confirmName}
                  onChange={(e) => setConfirmName(e.target.value)}
                  placeholder={user?.name ?? ""}
                  autoComplete="off"
                />
              </div>
              {error && (
                <div className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <Button
            onClick={handleDelete}
            disabled={!canDelete}
            variant="destructive"
          >
            {isDeleting ? "Deleting..." : "Delete User"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
