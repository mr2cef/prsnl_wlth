// scripts/seed-admin.ts
// Run once to create the first admin user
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

async function main() {
  console.log("Creating admin user...");

  // Check if admin already exists
  const existing = await prisma.user.findFirst({
    where: { role: "admin" },
  });

  if (existing) {
    if (!process.argv.includes("--reset")) {
      console.log(`Admin user already exists: ${existing.email}`);
      return;
    }
    // Reset password
    const saltBytes = crypto.getRandomValues(new Uint8Array(16));
    const salt = bytesToHex(saltBytes);
    const key = await scryptAsync("admin1234".normalize("NFKC"), salt, {
      N: 16384, r: 16, p: 1, dkLen: 64,
      maxmem: 128 * 16384 * 16 * 2,
    });
    const hashedPassword = `${salt}:${bytesToHex(key)}`;
    await prisma.account.updateMany({
      where: { userId: existing.id, providerId: "credential" },
      data: { password: hashedPassword, updatedAt: new Date() },
    });
    console.log(`Password reset for ${existing.email}`);
    console.log("  New password: admin1234");
    return;
  }

  // Better Auth uses scrypt (same algo as better-auth/dist/crypto/password.mjs)
  // Format: hexSalt:hexKey
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = bytesToHex(saltBytes);
  const key = await scryptAsync("admin1234".normalize("NFKC"), salt, {
    N: 16384, r: 16, p: 1, dkLen: 64,
    maxmem: 128 * 16384 * 16 * 2,
  });
  const hashedPassword = `${salt}:${bytesToHex(key)}`;

  // Create user directly (Better Auth user table schema)
  const userId = crypto.randomUUID();
  const now = new Date();

  await prisma.user.create({
    data: {
      id: userId,
      email: "admin@depot.local",
      name: "Admin",
      emailVerified: true,
      role: "admin",
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
    },
  });

  // Create account record (Better Auth requires this for email/password login)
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

  console.log("Admin user created:");
  console.log("  Email: admin@depot.local");
  console.log("  Password: admin1234");
  console.log("  IMPORTANT: Change the password after first login.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
