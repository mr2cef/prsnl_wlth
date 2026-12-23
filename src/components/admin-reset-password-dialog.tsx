"use client";

import { startTransition, useActionState } from "react";

import { FormError } from "@/components/form-message";
import { useConfirmPassword } from "@/components/password-confirm";
import { TempPasswordField } from "@/components/temp-password-field";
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
import { adminResetUserPassword } from "@/lib/actions/admin";
import { errorMessage } from "@/lib/api-client";
import { useBusyGuard } from "@/lib/use-busy-guard";

export type ResetTarget = { id: string; name: string; role: string | null };

interface AdminResetPasswordDialogProps {
  user: ResetTarget | null;
  onClose: () => void;
}

export function AdminResetPasswordDialog({ user, onClose }: AdminResetPasswordDialogProps) {
  // While resetting, the dialog stays open: closing would lose the temporary password
  const guard = useBusyGuard((open) => !open && onClose());
  return (
    <AlertDialog open={user !== null} onOpenChange={guard.onOpenChange}>
      <AlertDialogContent className="sm:max-w-[425px]">
        {/* Inside the content, so closing the dialog resets it */}
        {user && (
          <ResetPassword key={user.id} user={user} onClose={onClose} setBusy={guard.setBusy} />
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ResetPassword({
  user,
  onClose,
  setBusy,
}: {
  user: ResetTarget;
  onClose: () => void;
  setBusy: (busy: boolean) => void;
}) {
  const confirmPassword = useConfirmPassword();
  // A normal Button, not AlertDialogAction: Radix would close before the reset ends
  // busy is set before the action: updates inside it only show once it has finished
  const [state, reset, pending] = useActionState<
    Partial<Awaited<ReturnType<typeof adminResetUserPassword>>>,
    void
  >(async () => {
    try {
      if (user.role === "admin") await confirmPassword();
      return await adminResetUserPassword(user.id);
    } catch (err) {
      return { error: errorMessage(err, "Failed to reset password") };
    } finally {
      setBusy(false);
    }
  }, {});
  const tempPassword = "tempPassword" in state ? state.tempPassword : undefined;
  const error = pending || !("error" in state) ? undefined : state.error;

  if (tempPassword) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Password reset</AlertDialogTitle>
          <AlertDialogDescription>
            Share this temporary password securely — it will not be shown again. The user will be
            required to change it on next login.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <TempPasswordField password={tempPassword} />
        <AlertDialogFooter>
          <Button onClick={onClose}>Done</Button>
        </AlertDialogFooter>
      </>
    );
  }

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Reset password</AlertDialogTitle>
        <AlertDialogDescription>
          Reset password for <strong>{user.name}</strong>? This will revoke all their sessions and
          force a password change on next login.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <FormError message={error} />
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
        <Button
          onClick={() => {
            setBusy(true);
            startTransition(reset);
          }}
          disabled={pending}
        >
          {pending ? "Resetting..." : "Reset password"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
