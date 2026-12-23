"use client";

import { createContext, use, useCallback, useState } from "react";

import { FormError } from "@/components/form-message";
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
import { ApiError, api, errorMessage } from "@/lib/api-client";

/** Resolves once the password was entered, at once if that was recent; throws on cancel. */
type ConfirmPassword = () => Promise<void>;

interface Waiting {
  resolve: () => void;
  reject: (reason: Error) => void;
}

const ConfirmContext = createContext<ConfirmPassword | null>(null);

/** Call the function before a request to a route with `confirmed: true`. */
export function useConfirmPassword(): ConfirmPassword {
  const confirm = use(ConfirmContext);
  if (!confirm) throw new Error("useConfirmPassword needs a PasswordConfirmProvider");
  return confirm;
}

export function PasswordConfirmProvider({ children }: { children: React.ReactNode }) {
  const [waiting, setWaiting] = useState<Waiting | null>(null);

  const confirm = useCallback(async () => {
    if ((await api.admin.confirmation()).confirmed) return;
    // Not Promise.withResolvers(): older browsers lack it
    await new Promise<void>((resolve, reject) => setWaiting({ resolve, reject }));
  }, []);

  return (
    <ConfirmContext value={confirm}>
      {children}
      <Dialog
        open={waiting !== null}
        onOpenChange={(open) => {
          if (open) return;
          waiting?.reject(new ApiError(0, "Cancelled: the password is needed for this"));
          setWaiting(null);
        }}
      >
        <DialogContent>
          <ConfirmForm
            onConfirmed={() => {
              waiting?.resolve();
              setWaiting(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </ConfirmContext>
  );
}

function ConfirmForm({ onConfirmed }: { onConfirmed: () => void }) {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // Not useAction(): React shows the outcome of async actions together, and the action that
  // asked for the password waits for this one, so neither would ever finish
  async function submit() {
    setPending(true);
    setError(undefined);
    try {
      await api.admin.confirm({ password });
      onConfirmed();
    } catch (err) {
      setError(errorMessage(err, "Could not check the password"));
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle>Confirm with your password</DialogTitle>
        <DialogDescription>
          This concerns the data of all users. You will not be asked again for 10 minutes.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Your password</Label>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <DialogFooter>
        <Button type="submit" disabled={pending || !password}>
          {pending ? "Checking..." : "Confirm"}
        </Button>
      </DialogFooter>
    </form>
  );
}
