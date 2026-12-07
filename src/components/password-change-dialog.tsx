"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useState } from "react";

import { FormError, FormSuccess } from "@/components/form-message";
import { MIN_PASSWORD_LENGTH, PasswordStrengthBar } from "@/components/password-strength-bar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearMustChangePassword } from "@/lib/actions/auth";
import { formText } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";

/**
 * `required`: after login with a temporary password; cannot be closed, signs out other
 * sessions and clears the flag. Otherwise opened from the user menu.
 */
type PasswordChangeDialogProps =
  { required: true } | { required?: false; open: boolean; onOpenChange: (open: boolean) => void };

const FAILED = "Failed to change password.";

interface FormResult {
  error?: string;
  done?: boolean;
}

export function PasswordChangeDialog(props: PasswordChangeDialogProps) {
  const required = props.required === true;
  const close = required ? undefined : () => props.onOpenChange(false);

  return (
    <Dialog open={required || props.open} onOpenChange={required ? undefined : props.onOpenChange}>
      <DialogContent className="sm:max-w-[425px]" showCloseButton={!required}>
        <DialogHeader>
          <DialogTitle>{required ? "Password change required" : "Change password"}</DialogTitle>
          <DialogDescription>
            {required
              ? "Your account requires a password change before continuing."
              : "Enter your current password and choose a new one."}
          </DialogDescription>
        </DialogHeader>
        {/* Rendered inside the content, so closing the dialog resets the form */}
        <PasswordChangeForm required={required} onClose={close} />
      </DialogContent>
    </Dialog>
  );
}

function PasswordChangeForm({ required, onClose }: { required: boolean; onClose?: () => void }) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [state, submit, pending] = useActionState<FormResult, FormData>(async (_prev, form) => {
    const next = formText(form, "new");
    if (next.length < MIN_PASSWORD_LENGTH) {
      return { error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
    }
    if (next !== formText(form, "confirm")) {
      return { error: "New password and confirmation do not match." };
    }
    try {
      const { error } = await authClient.changePassword({
        currentPassword: formText(form, "current"),
        newPassword: next,
        revokeOtherSessions: required,
      });
      if (error) return { error: error.message ?? FAILED };
    } catch (err) {
      return { error: err instanceof Error ? err.message : FAILED };
    }
    if (required) {
      await clearMustChangePassword();
      router.refresh();
    } else if (onClose) {
      setTimeout(onClose, 1500);
    }
    return { done: true };
  }, {});

  return (
    <form
      onSubmit={(e) => {
        // Submit without the automatic form reset, so a failed attempt keeps the input
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => submit(form));
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="current-password">
          {required ? "Temporary password" : "Current password"}
        </Label>
        {required && (
          <p className="-mt-1 text-xs text-muted-foreground">
            Enter the temporary password you were given.
          </p>
        )}
        <Input
          id="current-password"
          name="current"
          type="password"
          required
          autoComplete="current-password"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-password">New password</Label>
        <Input
          id="new-password"
          name="new"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          autoComplete="new-password"
        />
        <PasswordStrengthBar password={newPassword} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <Input
          id="confirm-password"
          name="confirm"
          type="password"
          required
          autoComplete="new-password"
        />
      </div>
      <FormError message={state.error} />
      {!required && <FormSuccess message={state.done && "Password changed successfully."} />}
      <DialogFooter>
        {onClose && (
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending || state.done} className={required ? "w-full" : ""}>
          {pending ? "Changing..." : required ? "Set new password" : "Change password"}
        </Button>
      </DialogFooter>
    </form>
  );
}
