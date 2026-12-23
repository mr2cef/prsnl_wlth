import { resolve } from "node:path";

/** The SQLite file. Files that belong to it (backup settings, a staged restore) lie next to it. */
export const DATABASE_PATH = resolve(
  /* turbopackIgnore: true */ process.env.DATABASE_URL?.replace("file:", "") ?? "./dev.db",
);
