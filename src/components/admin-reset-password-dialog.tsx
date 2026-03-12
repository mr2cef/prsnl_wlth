"use client";

import { useState } from "react";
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
import { adminResetUserPassword } from "@/lib/actions/admin";
import { Copy, Check } from "lucide-react";

interface AdminResetPasswordDialogProps {
  user: { id: string; name: string } | null;
  onClose: () => void;
}

type DialogState = "confirm" | "result";

export function AdminResetPasswordDialog({
  user,
  onClose,
}: AdminResetPasswordDialogProps) {
  const [state, setState] = useState<DialogState>("confirm");
  const [tempPassword, setTempPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function handleClose() {
    setState("confirm");
    setTempPassword("");
    setError(null);
    setIsLoading(false);
    setCopied(false);
    onClose();
  }

  async function handleReset() {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await adminResetUserPassword(user.id);
      setTempPassword(result.tempPassword);
      setState("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCopy() {
    await navigator.clipboard.writeText(tempPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <AlertDialog open={user !== null} onOpenChange={(open) => !open && handleClose()}>
      <AlertDialogContent className="sm:max-w-[425px]">
        {state === "confirm" ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset password</AlertDialogTitle>
              <AlertDialogDescription>
                Reset password for <strong>{user?.name}</strong>? This will
                revoke all their sessions and force a password change on next
                login.
              </AlertDialogDescription>
            </AlertDialogHeader>
            {error && (
              <div className="rounded-md border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel onClick={handleClose} disabled={isLoading}>
                Cancel
              </AlertDialogCancel>
              <Button onClick={handleReset} disabled={isLoading}>
                {isLoading ? "Resetting..." : "Reset Password"}
              </Button>
            </AlertDialogFooter>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>Password reset</AlertDialogTitle>
              <AlertDialogDescription>
                Share this temporary password securely — it will not be shown
                again. The user will be required to change it on next login.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-2">
              <Label>Temporary Password</Label>
              <div className="flex gap-2">
                <Input
                  value={tempPassword}
                  readOnly
                  className="font-mono"
                  onClick={(e) => (e.target as HTMLInputElement).select()}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleCopy}
                  title="Copy to clipboard"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            <AlertDialogFooter>
              <Button onClick={handleClose}>Done</Button>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
