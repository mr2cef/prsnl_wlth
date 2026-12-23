import { describe, expect, it } from "vitest";

import { decryptBackup, encryptBackup, isEncrypted, openSecret, sealSecret } from "../crypto";

describe("encryptBackup", () => {
  const data = Buffer.from("the whole database");

  it("comes back with the same password only", async () => {
    const encrypted = await encryptBackup(data, "correct horse");
    expect(isEncrypted(encrypted)).toBe(true);
    expect(encrypted.includes(data)).toBe(false);
    expect(await decryptBackup(encrypted, "correct horse")).toEqual(data);
    expect(await decryptBackup(encrypted, "wrong horse")).toBeNull();
  });

  it("still reads backups of v0.9.0", async () => {
    // encryptBackup() of v0.9.0 with the text above
    const old = Buffer.from(
      "REVQT1RCSzH+2c1UPoG/nYjO35Y3d3nVrh/1QjLu2BnZkhJ4sw8EljrOyZ5q9Ufq7wvO+LFjfk+SyshybEJBAPQVLysLPg==",
      "base64",
    );
    expect(isEncrypted(old)).toBe(true);
    expect(await decryptBackup(old, "correct horse")).toEqual(data);
  });

  it("notices a changed or cut file", async () => {
    const encrypted = await encryptBackup(data, "correct horse");
    const changed = Buffer.from(encrypted);
    changed[changed.length - 1] ^= 1;
    expect(await decryptBackup(changed, "correct horse")).toBeNull();
    expect(await decryptBackup(encrypted.subarray(0, 30), "correct horse")).toBeNull();
  });

  it("does not take a plain backup for an encrypted one", () => {
    expect(isEncrypted(data)).toBe(false);
  });
});

describe("sealSecret", () => {
  it("is only readable with the same app secret", () => {
    const sealed = sealSecret("s3-key", "app-secret");
    expect(sealed).not.toContain("s3-key");
    expect(openSecret(sealed, "app-secret")).toBe("s3-key");
    expect(openSecret(sealed, "other")).toBeNull();
  });
});
