"use client";

import { useState } from "react";

import { FormError } from "@/components/form-message";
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

interface AdminResetPasswordDialogProps {
  user: { id: string; name: string } | null;
  onClose: () => void;
}

export function AdminResetPasswordDialog({ user, onClose }: AdminResetPasswordDialogProps) {
  return (
    <AlertDialog open={user !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="sm:max-w-[425px]">
        {/* Inside the content, so closing the dialog resets it */}
        {user && <ResetPassword user={user} onClose={onClose} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ResetPassword({
  user,
  onClose,
}: {
  user: { id: string; name: string };
  onClose: () => void;
}) {
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // A normal Button, not AlertDialogAction: Radix would close before the reset ends
  async function handleReset() {
    setPending(true);
    setError(null);
    try {
      setTempPassword((await adminResetUserPassword(user.id)).tempPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setPending(false);
    }
  }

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
        <Button onClick={handleReset} disabled={pending}>
          {pending ? "Resetting..." : "Reset password"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
