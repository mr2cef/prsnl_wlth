"use client";

import { useState } from "react";

import { FormError, FormWarning } from "@/components/form-message";
import { useConfirmPassword } from "@/components/password-confirm";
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
import { ApiError, api, pollUntil, type BackupDto } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import { useAction } from "@/lib/use-action";

/** A backup from the bucket, or a file the admin picks in the dialog. */
export type RestoreSource = { backup: BackupDto } | { upload: true };

const CONFIRM_WORD = "RESTORE";
/** The server stops a second after its answer; asking earlier would reach the old one. */
const RESTART_WAIT_MS = 4000;

interface BackupRestoreDialogProps {
  source: RestoreSource | null;
  canRestore: boolean;
  /** Backups are encrypted now, so one that is not deserves a second look. */
  encrypts: boolean;
  timeZone: string;
  onClose: () => void;
}

export function BackupRestoreDialog({ source, onClose, ...props }: BackupRestoreDialogProps) {
  return (
    <AlertDialog open={source !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        {/* Inside the content, so closing the dialog resets it */}
        {source && <Restore source={source} {...props} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Restore({
  source,
  canRestore,
  encrypts,
  timeZone,
}: Omit<BackupRestoreDialogProps, "source" | "onClose"> & { source: RestoreSource }) {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const backup = "backup" in source ? source.backup : null;

  const confirmPassword = useConfirmPassword();

  const restore = useAction(async () => {
    await confirmPassword();
    if (backup) {
      await api.backups.restore({ name: backup.name, ...(password && { password }) });
    } else if (file) {
      const form = new FormData();
      form.set("file", file);
      form.set("password", password);
      await api.backups.restoreFile(form);
    }
    await new Promise((resolve) => setTimeout(resolve, RESTART_WAIT_MS));
    const health = await pollUntil(api.health, (h) => h.status === "ok", {
      intervalMs: 2000,
      attempts: 60,
    });
    if (!health) {
      throw new ApiError(0, "The app has not come back yet. Check the container and its log.");
    }
    // A full load drops the state of the old database; without a session it leads to the login
    window.location.reload();
  }, "Restore failed");
  const busy = restore.pending || restore.done;

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {backup
            ? `Restore the backup of ${formatDateTime(backup.createdAt, timeZone)}?`
            : "Restore from a file"}
        </AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div className="flex flex-col gap-3">
            <span>
              This replaces everything: users, depots, transactions and watchlists. Changes made
              since the backup are lost. The app restarts and everyone has to sign in again.
            </span>
            {!canRestore && (
              <FormWarning message="Restoring in the app needs the Docker image. The README describes how to do it by hand." />
            )}
            {encrypts && backup && !backup.encrypted && (
              <FormWarning message="This backup is not encrypted, although encryption is on. Restore it only if it is from before you turned that on." />
            )}
            {!backup && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="restore-file" className="text-foreground">
                  Backup file
                </Label>
                <Input
                  id="restore-file"
                  type="file"
                  accept=".gz,.enc,.db"
                  disabled={busy}
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>
            )}
            {(!backup || backup.encrypted) && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="restore-password" className="text-foreground">
                  Password, if the backup is encrypted with another one than the saved
                </Label>
                <Input
                  id="restore-password"
                  type="password"
                  autoComplete="off"
                  value={password}
                  disabled={busy}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="restore-confirm" className="text-foreground">
                Type {CONFIRM_WORD} to confirm
              </Label>
              <Input
                id="restore-confirm"
                autoComplete="off"
                value={confirm}
                disabled={busy}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <FormError message={restore.error} />
          </div>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
        <Button
          variant="destructive"
          onClick={() => restore.run()}
          disabled={!canRestore || busy || confirm !== CONFIRM_WORD || (!backup && !file)}
        >
          {busy ? "Restoring, please wait..." : "Restore"}
        </Button>
      </AlertDialogFooter>
    </>
  );
}
