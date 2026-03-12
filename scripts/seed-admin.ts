// scripts/seed-admin.ts
// Seed a default admin user on first container start.
// Skips entirely if any admin already exists.
// Reads ADMIN_EMAIL and ADMIN_PASSWORD from env (defaults: admin@depot.local / admin1234).
// Usage: npx tsx scripts/seed-admin.ts

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { scryptAsync } from "@noble/hashes/scrypt.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import * as dotenv from "dotenv";

dotenv.config();

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL?.replace("file:", "") ?? "./dev.db",
});

const prisma = new PrismaClient({ adapter });

async function hashPassword(password: string): Promise<string> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = bytesToHex(saltBytes);
  const key = await scryptAsync(password.normalize("NFKC"), salt, {
    N: 16384, r: 16, p: 1, dkLen: 64,
    maxmem: 128 * 16384 * 16 * 2,
  });
  return `${salt}:${bytesToHex(key)}`;
}

async function main() {
  // Check if any admin already exists — skip entirely
  const existing = await prisma.user.findFirst({
    where: { role: "admin" },
  });

  if (existing) {
    console.log(`Admin already exists: ${existing.email} — skipping seed.`);
    return;
  }

  const email = process.env.ADMIN_EMAIL ?? "admin@depot.local";
  const password = process.env.ADMIN_PASSWORD ?? "admin1234";
  const hashedPassword = await hashPassword(password);

  const userId = crypto.randomUUID();
  const now = new Date();

  await prisma.user.create({
    data: {
      id: userId,
      email,
      name: "Admin",
      emailVerified: true,
      role: "admin",
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
    },
  });

  await prisma.account.create({
    data: {
      id: crypto.randomUUID(),
      userId,
      accountId: userId,
      providerId: "credential",
      password: hashedPassword,
      createdAt: now,
      updatedAt: now,
    },
  });

  console.log(`Admin user created: ${email}`);
  if (!process.env.ADMIN_PASSWORD) {
    console.log("  Default password: admin1234");
    console.log("  Set ADMIN_PASSWORD env var to use a custom password.");
  }
  console.log("  You will be prompted to change your password on first login.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
