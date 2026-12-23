import { Cron } from "croner";

/** Hours of the schedule and times on the backup page are in this zone, like the nightly refresh. */
export const BACKUP_TIME_ZONE = "Europe/Berlin";

/** The `days`-th next time it is `hour` o'clock after `from`: 1 is the coming one. */
export function nextBackupAt(from: Date, days: number, hour: number): Date {
  const slot = new Cron(`0 ${hour} * * *`, { timezone: BACKUP_TIME_ZONE })
    .nextRuns(days, from)
    .at(-1);
  if (!slot) throw new Error("No next backup time");
  return slot;
}
