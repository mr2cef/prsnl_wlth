import { createReadStream, renameSync, rmSync } from "node:fs";
import { open } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { buffer } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";

import Database from "better-sqlite3";

import { badRequest } from "@/lib/api/errors";
import { DATABASE_PATH } from "@/lib/database-path";

/**
 * Files of a restore, next to the database. On start, docker/entrypoint.sh puts `-restore`
 * in place of the database and moves it to RESTORE_FAILED_PATH if its migration fails.
 */
export const RESTORE_FAILED_PATH = `${DATABASE_PATH}-restore-failed`;

/** Far above any real database, but a manipulated file cannot fill memory or disk. */
export const MAX_BACKUP_BYTES = 256 * 1024 * 1024;
const MAX_DATABASE_BYTES = 1024 * 1024 * 1024;

/** Passes data on and fails once there is more than `max`. */
export function atMost(max: number): Transform {
  let seen = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, done) {
      seen += chunk.length;
      if (seen > max) done(badRequest("The backup is too large"));
      else done(null, chunk);
    },
  });
}

const SQLITE_HEADER = Buffer.from("SQLite format 3\0");
const isGzip = (data: Buffer) => data[0] === 0x1f && data[1] === 0x8b;

/** Sessions are left out: old sign-ins must not come back, nor leave the server. */
function removeSessions(path: string): void {
  const db = new Database(path);
  try {
    db.pragma("journal_mode = DELETE");
    db.pragma("secure_delete = ON"); // Overwrites the rows instead of only unlinking them
    db.exec("DELETE FROM session; DELETE FROM verification;");
  } finally {
    db.close();
  }
}

/** A consistent copy of the running database, gzipped. */
export async function dumpDatabase(databasePath = DATABASE_PATH): Promise<Buffer<ArrayBuffer>> {
  const copy = `${databasePath}-backup.tmp`;
  rmSync(copy, { force: true });
  try {
    const source = new Database(databasePath, { readonly: true, fileMustExist: true });
    try {
      await source.backup(copy); // In small steps, so requests go on meanwhile
    } finally {
      source.close();
    }
    removeSessions(copy);
    const gzip = createGzip();
    const [data] = await Promise.all([buffer(gzip), pipeline(createReadStream(copy), gzip)]);
    return data;
  } finally {
    rmSync(copy, { force: true });
  }
}

/** Names of the migrations a database has applied; throws if it is not one of this app. */
function appliedMigrations(db: Database.Database): string[] {
  return db
    .prepare("SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL")
    .pluck()
    .all() as string[];
}

function readFrom<T>(path: string, read: (db: Database.Database) => T): T {
  const db = new Database(path, { readonly: true, fileMustExist: true });
  try {
    return read(db);
  } finally {
    db.close();
  }
}

/** Why a file cannot replace the database, or null if it can. */
function findProblem(path: string, databasePath: string): string | null {
  const known = new Set(readFrom(databasePath, appliedMigrations));
  try {
    return readFrom(path, (db) => {
      if (db.pragma("quick_check", { simple: true }) !== "ok") return "The backup is damaged";
      if (appliedMigrations(db).some((name) => !known.has(name))) {
        return "The backup comes from a newer version of the app. Update the app first";
      }
      const admins = db.prepare("SELECT count(*) FROM user WHERE role = 'admin'").pluck().get();
      return admins === 0 ? "The backup has no admin, nobody could manage the app" : null;
    });
  } catch {
    return "The file is not a backup of this app";
  }
}

/**
 * Checks a decrypted backup (gzipped or a plain database file) and puts it where the next
 * start picks it up. The running database stays untouched.
 */
export async function stageRestore(
  data: Buffer,
  databasePath = DATABASE_PATH,
  maxBytes = MAX_DATABASE_BYTES,
): Promise<void> {
  const gzipped = isGzip(data);
  if (!gzipped && !data.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER)) {
    throw badRequest("The file is not a backup of this app");
  }
  const temporary = `${databasePath}-restore.tmp`;
  try {
    const target = (await open(temporary, "w", 0o600)).createWriteStream();
    const unzip = gzipped ? [createGunzip()] : [];
    await pipeline([Readable.from([data]), ...unzip, atMost(maxBytes), target]).catch(
      (err: unknown) => {
        // zlib's own errors; others, like a full disk, are not the file's fault
        const code = (err as NodeJS.ErrnoException).code ?? "";
        throw code.startsWith("Z_") ? badRequest("The backup is damaged") : err;
      },
    );
    const problem = findProblem(temporary, databasePath);
    if (problem) throw badRequest(problem);
    removeSessions(temporary);
    renameSync(temporary, `${databasePath}-restore`);
  } finally {
    rmSync(temporary, { force: true });
  }
}
