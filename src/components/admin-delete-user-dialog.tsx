"use client";

import { startTransition, useActionState, useState } from "react";

import { FormError } from "@/components/form-message";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { adminDeleteUser, adminGetUserDataCounts } from "@/lib/actions/admin";
import { useLoad } from "@/lib/use-load";

type User = { id: string; name: string };

interface AdminDeleteUserDialogProps {
  user: User | null;
  onClose: () => void;
}

export function AdminDeleteUserDialog({ user, onClose }: AdminDeleteUserDialogProps) {
  return (
    <AlertDialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        {/* Inside the content, so closing the dialog resets it */}
        {user && <DeleteUser key={user.id} user={user} onClose={onClose} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function DeleteUser({ user, onClose }: { user: User; onClose: () => void }) {
  const [confirmName, setConfirmName] = useState("");
  const counts = useLoad(user.id, (id) => adminGetUserDataCounts(id));

  // A normal Button, not AlertDialogAction: Radix would close before the delete ends
  const [failed, remove, isDeleting] = useActionState<{ error: string } | null, void>(async () => {
    const result = await adminDeleteUser(user.id).catch(() => ({
      error: "Failed to delete user",
    }));
    if ("error" in result) return result;
    onClose();
    return null;
  }, null);

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete user &ldquo;{user.name}&rdquo;?</AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div className="flex flex-col gap-3">
            <span>This action is permanent and cannot be undone.</span>
            {counts.loading ? (
              <span className="text-muted-foreground">Loading data counts...</span>
            ) : !counts.data ? (
              <span className="text-muted-foreground">
                Could not load how much data this user has.
              </span>
            ) : (
              <span>
                This will permanently delete{" "}
                <strong>{plural(counts.data.depotCount, "depot", "depots")}</strong>,{" "}
                <strong>
                  {plural(counts.data.transactionCount, "transaction", "transactions")}
                </strong>
                , and{" "}
                <strong>
                  {plural(counts.data.watchlistCount, "watchlist entry", "watchlist entries")}
                </strong>
                .
              </span>
            )}
            <div className="flex flex-col gap-2 pt-1">
              <Label htmlFor="confirm-name" className="text-foreground">
                Type <strong>{user.name}</strong> to confirm:
              </Label>
              <Input
                id="confirm-name"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={user.name}
                autoComplete="off"
              />
            </div>
            <FormError message={failed?.error} />
          </div>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
        <Button
          onClick={() => startTransition(remove)}
          disabled={confirmName !== user.name || isDeleting}
          variant="destructive"
        >
          {isDeleting ? "Deleting..." : "Delete user"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
