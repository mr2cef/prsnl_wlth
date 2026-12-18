"use client";

import { startTransition, useActionState } from "react";

import { FormError } from "@/components/form-message";
import { TempPasswordField } from "@/components/temp-password-field";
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
import { adminCreateUser } from "@/lib/actions/admin";
import { useBusyGuard } from "@/lib/use-busy-guard";

interface AdminCreateUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AdminCreateUserDialog({ open, onOpenChange }: AdminCreateUserDialogProps) {
  // While creating, the dialog stays open: closing would lose the temporary password
  const guard = useBusyGuard(onOpenChange);
  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogContent className="sm:max-w-[425px]" showCloseButton={!guard.busy}>
        {/* Inside the content, so closing the dialog resets the form */}
        <CreateUserForm onDone={() => onOpenChange(false)} setBusy={guard.setBusy} />
      </DialogContent>
    </Dialog>
  );
}

function CreateUserForm({
  onDone,
  setBusy,
}: {
  onDone: () => void;
  setBusy: (busy: boolean) => void;
}) {
  const [state, create, pending] = useActionState<
    { error?: string; tempPassword?: string },
    FormData
  >(async (_prev, form) => {
    // setBusy(true) runs in onSubmit: updates inside the action only show once it has finished
    try {
      return await adminCreateUser(form);
    } catch {
      return { error: "Failed to create user" };
    } finally {
      setBusy(false);
    }
  }, {});

  if (state.tempPassword) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>User created</DialogTitle>
          <DialogDescription>
            Share this temporary password securely — it will not be shown again. The user will be
            required to change it on first login.
          </DialogDescription>
        </DialogHeader>
        <TempPasswordField password={state.tempPassword} />
        <DialogFooter>
          <Button onClick={onDone}>Done</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Create user</DialogTitle>
        <DialogDescription>
          A temporary password will be auto-generated and shown once after creation.
        </DialogDescription>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          // Without the automatic reset, a failed attempt keeps name and email
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setBusy(true);
          startTransition(() => create(form));
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" placeholder="Jane Smith" required autoComplete="off" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="jane@example.com"
            required
            autoComplete="off"
          />
        </div>
        <FormError message={state.error} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDone} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating..." : "Create user"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
