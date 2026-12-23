import { describe, expect, it } from "vitest";

import { BackupSettingsSchema } from "@/lib/api/schemas";

import { rescheduled, withSavedSecrets, type BackupSettings } from "../settings";

const form = {
  endpoint: "https://s3.fr-par.scw.cloud/",
  region: "fr-par",
  bucket: "my-backups",
  folder: "depot-manager",
  accessKeyId: "key",
  secretAccessKey: "",
  pathStyle: true,
  enabled: true,
  intervalDays: 3,
  hour: 3,
  keep: 14,
  encrypt: false,
  password: "",
};
const input = BackupSettingsSchema.parse(form);
const saved: BackupSettings = { ...input, secretAccessKey: "old-secret", password: "old-password" };

describe("BackupSettingsSchema", () => {
  it("drops the slash at the end of the endpoint", () => {
    expect(input.endpoint).toBe("https://s3.fr-par.scw.cloud");
  });

  it.each([
    { endpoint: "ftp://x.com" },
    { bucket: "Not/valid" },
    { folder: "../up" },
    { intervalDays: 8 },
    { password: "short" },
  ])("refuses %o", (change) => {
    expect(BackupSettingsSchema.safeParse({ ...form, ...change }).success).toBe(false);
  });
});

describe("withSavedSecrets", () => {
  it("keeps saved secrets where the field is empty", () => {
    expect(withSavedSecrets(input, saved)).toMatchObject({
      secretAccessKey: "old-secret",
      password: "old-password",
    });
    const next = withSavedSecrets({ ...input, secretAccessKey: "new" }, saved);
    expect(next.secretAccessKey).toBe("new");
  });

  it("needs a secret key, and a password only for encryption", () => {
    expect(() => withSavedSecrets(input, null)).toThrow("Secret key");
    const first = { ...input, secretAccessKey: "new" };
    expect(withSavedSecrets(first, null).password).toBeNull();
    expect(() => withSavedSecrets({ ...first, encrypt: true }, null)).toThrow("password");
  });
});

describe("rescheduled", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const file = { settings: saved, lastRun: null, nextRunAt: "2026-12-26T02:00:00.000Z" };

  it("leaves the next run alone unless the schedule changes", () => {
    expect(rescheduled(file, input, now)).toBe(file.nextRunAt);
    expect(rescheduled(file, { ...input, hour: 5 }, now)).toBe("2026-12-25T04:00:00.000Z");
  });

  it("starts at the coming hour when switched on, and stops when switched off", () => {
    const off = { settings: { ...saved, enabled: false }, lastRun: null, nextRunAt: null };
    expect(rescheduled(off, input, now)).toBe("2026-12-25T02:00:00.000Z");
    expect(rescheduled(file, { ...input, enabled: false }, now)).toBeNull();
  });
});
