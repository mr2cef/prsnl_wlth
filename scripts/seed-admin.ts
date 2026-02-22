// scripts/seed-admin.ts
// Run once to create the first admin user
// Usage: npx tsx scripts/seed-admin.ts

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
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
    console.log(`Admin user already exists: ${existing.email}`);
    return;
  }

  // Better Auth admin createUser requires the auth server to be running
  // For seeding, use direct database creation with bcrypt
  // This is acceptable ONLY for the initial seed — never use in app code
  const bcrypt = await import("bcryptjs");
  const hashedPassword = await bcrypt.hash("admin1234", 12);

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
