import { Cron } from "croner";

import { isBackupDue, runBackup } from "@/lib/backup/service";

let jobStarted = false; // Guard against double-registration in dev HMR

/** Looks every few minutes whether a backup is due, so one missed while off is made up for. */
export function startBackupJob() {
  if (jobStarted) return;
  jobStarted = true;

  new Cron(
    "*/5 * * * *",
    {
      protect: true, // prevent overlapping runs
      catch: (err: unknown) => {
        console.error("[backup] Automatic backup failed:", err);
      },
    },
    async () => {
      if (!isBackupDue()) return;
      await runBackup(true);
      console.info("[backup] Automatic backup saved");
    },
  );
}
