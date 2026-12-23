import { existsSync, rmSync } from "node:fs";
import { Readable } from "node:stream";
import { buffer } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";

import type { z } from "zod";

import { HttpError, badRequest, conflict } from "@/lib/api/errors";
import { BACKUP_NAME, type BackupSettingsSchema } from "@/lib/api/schemas";

import { decryptBackup, encryptBackup, isEncrypted } from "./crypto";
import {
  MAX_BACKUP_BYTES,
  RESTORE_FAILED_PATH,
  atMost,
  dumpDatabase,
  stageRestore,
} from "./database";
import { s3Client } from "./s3";
import { BACKUP_TIME_ZONE, nextBackupAt } from "./schedule";
import {
  readBackupFile,
  rescheduled,
  updateBackupFile,
  withSavedSecrets,
  type BackupRun,
} from "./settings";

type SettingsInput = z.output<typeof BackupSettingsSchema>;

/** Settings and state for the backup page; says which secrets are saved, but not their values. */
export function backupOverview() {
  const { settings, lastRun, nextRunAt } = readBackupFile();
  const { secretAccessKey = null, password = null, ...rest } = settings ?? {};
  return {
    settings: settings && (rest as Omit<typeof settings, "secretAccessKey" | "password">),
    hasSecretKey: secretAccessKey !== null,
    hasPassword: password !== null,
    lastRun,
    nextRunAt,
    timeZone: BACKUP_TIME_ZONE,
    canRestore: canRestore(),
    restoreFailed: existsSync(RESTORE_FAILED_PATH),
  };
}
export type BackupOverview = ReturnType<typeof backupOverview>;

/** Set in the Docker image, whose entrypoint swaps the database on start. */
const canRestore = () => process.env.RESTORE_ON_START === "1";

export function saveBackupSettings(input: SettingsInput): void {
  updateBackupFile((file) => ({
    settings: withSavedSecrets(input, file.settings),
    nextRunAt: rescheduled(file, input, new Date()),
  }));
}

function configured() {
  const { settings } = readBackupFile();
  if (!settings) throw badRequest("Set up the S3 storage first");
  const { secretAccessKey } = settings;
  // The app secret has changed, e.g. after a move to another server
  if (!secretAccessKey) throw badRequest("Enter the secret key of the S3 storage again");
  return { ...settings, secretAccessKey };
}

/** Writes, lists and deletes a small object: everything a backup needs. */
export async function testConnection(input: SettingsInput): Promise<void> {
  const s3 = s3Client(withSavedSecrets(input, readBackupFile().settings));
  await s3.put("connection-test", new TextEncoder().encode("ok"));
  await s3.list();
  await s3.remove("connection-test");
}

/** Newest first. Other objects in the folder are ignored, so they are never deleted either. */
const onlyBackups = <T extends { name: string }>(objects: T[]): T[] =>
  objects.filter((o) => BACKUP_NAME.test(o.name)).sort((a, b) => (a.name < b.name ? 1 : -1));

export async function listBackups() {
  return onlyBackups(await s3Client(configured()).list()).map(({ name, size }) => ({
    name,
    size,
    createdAt: name.replace(BACKUP_NAME, "$1T$2:$3:$4Z"),
    encrypted: name.endsWith(".enc"),
  }));
}

export const downloadBackup = (name: string) => s3Client(configured()).get(name);

/** A backup from the bucket in memory, for a restore. */
export async function loadBackup(name: string): Promise<Buffer> {
  const { body } = await downloadBackup(name);
  if (!body) throw badRequest("The backup is empty");
  const limit = atMost(MAX_BACKUP_BYTES);
  const source = Readable.fromWeb(body as ReadableStream);
  const [data] = await Promise.all([buffer(limit), pipeline(source, limit)]);
  return data;
}

export const deleteBackup = (name: string) => s3Client(configured()).remove(name);

// The job and the routes are separate bundles, so a variable of this module would exist twice
const lock = globalThis as unknown as { depotBackupBusy?: boolean };

async function exclusively<T>(run: () => Promise<T>): Promise<T> {
  if (lock.depotBackupBusy) throw conflict("A backup or restore is already running");
  lock.depotBackupBusy = true;
  try {
    return await run();
  } finally {
    lock.depotBackupBusy = false;
  }
}

const reason = (err: unknown) => (err instanceof Error ? err.message : String(err));

async function uploadBackup(): Promise<{ warning?: string }> {
  const settings = configured();
  const { encrypt, password, keep } = settings;
  if (encrypt && !password) throw badRequest("Enter the password for the encryption again");
  const s3 = s3Client(settings);

  const dump = await dumpDatabase();
  const time = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  const name = `depot-${time}Z.db.gz`;
  if (encrypt && password) {
    await s3.put(`${name}.enc`, new Uint8Array(await encryptBackup(dump, password)));
  } else {
    await s3.put(name, new Uint8Array(dump));
  }

  if (keep === 0) return {};
  try {
    for (const old of onlyBackups(await s3.list()).slice(keep)) await s3.remove(old.name);
    return {};
  } catch (err) {
    return { warning: `Old backups could not be deleted. ${reason(err)}` };
  }
}

/** Backs up now and remembers the outcome for the backup page. */
export async function runBackup(automatic = false): Promise<void> {
  await exclusively(async () => {
    let outcome: Pick<BackupRun, "error" | "warning">;
    let failure: unknown;
    try {
      outcome = await uploadBackup();
    } catch (err) {
      failure = err;
      outcome = { error: reason(err) };
    }
    const now = new Date();
    updateBackupFile(({ settings }) => ({
      lastRun: { at: now.toISOString(), automatic, ...outcome },
      ...(automatic &&
        settings?.enabled && {
          // After a failure the next day, not only after the whole interval
          nextRunAt: nextBackupAt(
            now,
            failure ? 1 : settings.intervalDays,
            settings.hour,
          ).toISOString(),
        }),
    }));
    if (failure) {
      if (failure instanceof HttpError) throw failure;
      throw new HttpError(500, `Backup failed: ${reason(failure)}`);
    }
  });
}

export function isBackupDue(now = new Date()): boolean {
  const { nextRunAt } = readBackupFile();
  return nextRunAt !== null && new Date(nextRunAt) <= now;
}

const RESTART_DELAY_MS = 1000;

/**
 * Checks a backup file, stages it and restarts the server, which swaps the database on
 * start. Without a password the saved one is tried. A backup that should be encrypted must
 * be: anyone who can write to the bucket could otherwise swap in a database of their own.
 */
export async function restoreBackup(
  name: string,
  load: () => Promise<Buffer>,
  enteredPassword?: string,
): Promise<void> {
  if (!canRestore()) throw badRequest("Restoring in the app needs the Docker image, see README");
  await exclusively(async () => {
    let data = await load();
    if (isEncrypted(data)) {
      const password = enteredPassword || readBackupFile().settings?.password;
      if (!password) throw badRequest("The backup is encrypted. Enter its password");
      const decrypted = await decryptBackup(data, password);
      if (!decrypted) throw badRequest("Wrong password, or the backup is damaged");
      data = decrypted;
    } else if (name.endsWith(".enc") || enteredPassword) {
      throw badRequest(
        "The backup is not encrypted, although it should be. Do not trust this file",
      );
    }
    await stageRestore(data);
    rmSync(RESTORE_FAILED_PATH, { force: true });
  });
  console.info("[backup] Restore prepared, restarting");
  // Time for the response; the container's restart policy starts the server again
  setTimeout(() => process.exit(0), RESTART_DELAY_MS);
}

/** Who did what with the backups, for the container log. */
export function logBackupAction(user: { email: string }, action: string): void {
  console.info("[backup] %s: %s", user.email, action);
}
