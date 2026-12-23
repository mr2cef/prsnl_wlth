import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

import type { z } from "zod";

import { badRequest } from "@/lib/api/errors";
import type { BackupSettingsSchema } from "@/lib/api/schemas";
import { DATABASE_PATH } from "@/lib/database-path";

import { openSecret, sealSecret } from "./crypto";
import { nextBackupAt } from "./schedule";

/**
 * Settings and state of the backups live in a file next to the database, not in it: the
 * S3 keys never end up in a backup, and a restore leaves them alone.
 */
const FILE = `${DATABASE_PATH}-backup.json`;

type SettingsInput = z.output<typeof BackupSettingsSchema>;

/** Secrets are null if none was entered or the app secret has changed since. */
export type BackupSettings = Omit<SettingsInput, "secretAccessKey" | "password"> & {
  secretAccessKey: string | null;
  password: string | null;
};

export interface BackupRun {
  at: string;
  automatic: boolean;
  error?: string;
  /** The backup is saved, but something after it failed. */
  warning?: string;
}

interface BackupFile {
  settings: BackupSettings | null;
  lastRun: BackupRun | null;
  /** Next automatic backup, null while the schedule is off. */
  nextRunAt: string | null;
}

const appSecret = () => process.env.BETTER_AUTH_SECRET ?? "";
const mapSecrets = (
  settings: BackupSettings,
  map: (value: string) => string | null,
): BackupSettings => ({
  ...settings,
  secretAccessKey: settings.secretAccessKey && map(settings.secretAccessKey),
  password: settings.password && map(settings.password),
});

export function readBackupFile(): BackupFile {
  if (!existsSync(FILE)) return { settings: null, lastRun: null, nextRunAt: null };
  const file = JSON.parse(readFileSync(FILE, "utf8")) as BackupFile;
  const settings = file.settings && mapSecrets(file.settings, (v) => openSecret(v, appSecret()));
  return { ...file, settings };
}

/** Synchronous from read to write, so two requests cannot overwrite each other's change. */
export function updateBackupFile(change: (file: BackupFile) => Partial<BackupFile>): void {
  const file = readBackupFile();
  const next = { ...file, ...change(file) };
  const settings = next.settings && mapSecrets(next.settings, (v) => sealSecret(v, appSecret()));
  writeFileSync(`${FILE}.tmp`, JSON.stringify({ ...next, settings }, null, 2), { mode: 0o600 });
  renameSync(`${FILE}.tmp`, FILE);
}

/** The entered settings, with the saved secrets where a field was left empty. */
export function withSavedSecrets(
  input: SettingsInput,
  saved: BackupSettings | null,
): BackupSettings & { secretAccessKey: string } {
  const secretAccessKey = input.secretAccessKey || saved?.secretAccessKey;
  if (!secretAccessKey) throw badRequest("Secret key is missing");
  const password = input.password || saved?.password || null;
  if (input.encrypt && !password) throw badRequest("Enter a password for the encryption");
  return { ...input, secretAccessKey, password };
}

/** The next run after a change of the settings: unchanged unless the schedule changed. */
export function rescheduled(
  file: BackupFile,
  next: Pick<BackupSettings, "enabled" | "intervalDays" | "hour">,
  now: Date,
): string | null {
  if (!next.enabled) return null;
  const { settings, nextRunAt } = file;
  const same =
    settings?.enabled && settings.intervalDays === next.intervalDays && settings.hour === next.hour;
  return same && nextRunAt ? nextRunAt : nextBackupAt(now, 1, next.hour).toISOString();
}
