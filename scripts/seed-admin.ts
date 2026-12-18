// Creates the initial admin on an empty database for a local setup (the Docker image does this on start).
// Usage: npx tsx scripts/seed-admin.ts [--reset]

import "dotenv/config";

import { ensureAdmin } from "../src/lib/initial-admin";
import { prisma } from "../src/lib/prisma";

const PASSWORD = "admin1234";

async function main() {
  const result = await ensureAdmin(prisma, {
    password: PASSWORD,
    reset: process.argv.includes("--reset"),
  });
  if (result.status === "skipped") {
    console.log(
      `Users exist already, nothing created (--reset sets the password of the initial admin to ${PASSWORD})`,
    );
    return;
  }
  console.log(`Admin ${result.status}: ${result.email} / ${result.password}`);
  console.log("The password must be changed at the first login.");
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
