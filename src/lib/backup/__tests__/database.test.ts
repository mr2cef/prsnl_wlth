import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { dumpDatabase, stageRestore } from "../database";

let dir: string;
let path: string;

/** A database with the tables a backup is checked for. */
function create(file: string, { migrations = ["1_init"], role = "admin" } = {}): Buffer {
  const db = new Database(file);
  db.exec(`CREATE TABLE _prisma_migrations (migration_name TEXT, finished_at TEXT);
    CREATE TABLE user (id TEXT, role TEXT); CREATE TABLE verification (id TEXT);
    CREATE TABLE session (token TEXT); INSERT INTO session VALUES ('secret-session-token');`);
  db.prepare("INSERT INTO user VALUES ('u1', ?)").run(role);
  for (const name of migrations) {
    db.prepare("INSERT INTO _prisma_migrations VALUES (?, 'now')").run(name);
  }
  db.close();
  return readFileSync(file);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "depot-backup-"));
  path = join(dir, "depot.db");
  create(path, { migrations: ["1_init", "2_more"] });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("dumpDatabase", () => {
  it("copies the data without sessions and leaves the original alone", async () => {
    const before = readFileSync(path);
    const dump = gunzipSync(await dumpDatabase(path));
    expect(dump.includes("secret-session-token")).toBe(false);
    expect(readFileSync(path)).toEqual(before);
    expect(existsSync(`${path}-backup.tmp`)).toBe(false);

    const copy = new Database(dump);
    expect(copy.prepare("SELECT role FROM user").pluck().get()).toBe("admin");
    copy.close();
  });
});

describe("stageRestore", () => {
  const staged = () => existsSync(`${path}-restore`);

  it("takes its own dump, a plain file and an older version", async () => {
    await stageRestore(await dumpDatabase(path), path);
    expect(staged()).toBe(true);
    rmSync(`${path}-restore`);
    await stageRestore(create(join(dir, "older.db")), path);
    expect(staged()).toBe(true);
  });

  it.each([
    ["a newer version", () => create(join(dir, "x.db"), { migrations: ["9_new"] }), "newer"],
    ["no admin", () => create(join(dir, "x.db"), { role: "user" }), "no admin"],
    ["a text file", () => Buffer.from("hello"), "not a backup"],
    ["a cut archive", () => gzipSync(readFileSync(path)).subarray(0, 200), "damaged"],
    ["another gzip file", () => gzipSync("hello"), "not a backup"],
  ])("refuses %s", async (_name, data, message) => {
    await expect(stageRestore(data(), path)).rejects.toThrow(message);
    expect(staged()).toBe(false);
    expect(existsSync(`${path}-restore.tmp`)).toBe(false);
  });

  it("stops unpacking at the limit", async () => {
    const zeros = gzipSync(Buffer.alloc(100_000));
    await expect(stageRestore(zeros, path, 50_000)).rejects.toThrow("too large");
    expect(existsSync(`${path}-restore.tmp`)).toBe(false);
  });

  it("refuses a database of another app", async () => {
    const other = join(dir, "other.db");
    const db = new Database(other);
    db.exec("CREATE TABLE notes (id TEXT)");
    db.close();
    await expect(stageRestore(readFileSync(other), path)).rejects.toThrow("not a backup");
  });
});
