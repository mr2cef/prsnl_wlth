import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  scrypt,
  type ScryptOptions,
} from "node:crypto";
import { promisify } from "node:util";

const IV_BYTES = 12;
const TAG_BYTES = 16;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/** AES-256-GCM: iv, tag, ciphertext. */
function seal(data: Uint8Array, key: Uint8Array): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}

/** Null if the key is wrong or the data was changed. */
function open(sealed: Buffer, key: Uint8Array): Buffer | null {
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, sealed.subarray(0, IV_BYTES), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAuthTag(sealed.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(sealed.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]);
  } catch {
    return null;
  }
}

// ─── Secrets in the settings file ─────────────────────────────────────────────

const settingsKey = (appSecret: string) =>
  new Uint8Array(hkdfSync("sha256", appSecret, "", "depot-manager backup settings", KEY_BYTES));

export const sealSecret = (value: string, appSecret: string): string =>
  seal(Buffer.from(value), settingsKey(appSecret)).toString("base64");

/** Null if the app secret has changed since. */
export const openSecret = (sealed: string, appSecret: string): string | null =>
  open(Buffer.from(sealed, "base64"), settingsKey(appSecret))?.toString() ?? null;

// ─── Backups with a password ──────────────────────────────────────────────────

/** Marks an encrypted backup; the digit is the version of the format. */
const MAGIC = Buffer.from("DEPOTBK2");
/** Written by v0.9.0, with a weaker key derivation. */
const MAGIC_V1 = Buffer.from("DEPOTBK1");
// More rounds (p) instead of a higher N, which would need 128 MB on a small server
const SCRYPT: ScryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const SCRYPT_V1: ScryptOptions = { ...SCRYPT, p: 1 };
const deriveKey = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

const startsWith = (data: Buffer, magic: Buffer) => data.subarray(0, magic.length).equals(magic);
export const isEncrypted = (data: Buffer) => startsWith(data, MAGIC) || startsWith(data, MAGIC_V1);

export async function encryptBackup(data: Uint8Array, password: string): Promise<Buffer> {
  const salt = randomBytes(SALT_BYTES);
  return Buffer.concat([
    MAGIC,
    salt,
    seal(data, await deriveKey(password, salt, KEY_BYTES, SCRYPT)),
  ]);
}

/** Null if the password is wrong or the file is damaged. */
export async function decryptBackup(data: Buffer, password: string): Promise<Buffer | null> {
  const start = MAGIC.length + SALT_BYTES;
  const options = startsWith(data, MAGIC_V1) ? SCRYPT_V1 : SCRYPT;
  const key = await deriveKey(password, data.subarray(MAGIC.length, start), KEY_BYTES, options);
  return open(data.subarray(start), key);
}
