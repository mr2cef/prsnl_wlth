import { ensureAdmin } from "@/lib/initial-admin";
import { prisma } from "@/lib/prisma";

/** Health probe for the container: throws if the database cannot be queried. */
export async function checkDatabase(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}

const REQUIRED_ENV = ["BETTER_AUTH_URL", "BETTER_AUTH_SECRET", "DATABASE_URL"] as const;

/**
 * Runs once when the production server starts (not during `next build`):
 * exits with missing configuration and creates the first admin on an
 * empty database. Its password is printed once; it must be changed at first login.
 */
export async function prepareProduction(): Promise<void> {
  const missing = REQUIRED_ENV.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    // Next.js only logs a throw from instrumentation and keeps serving 500s; exiting
    // makes the misconfiguration visible as a stopped container.
    console.error(
      `[startup] Missing environment variables: ${missing.join(", ")}. See .env.example.`,
    );
    process.exit(1);
  }

  let result;
  try {
    result = await ensureAdmin(prisma);
  } catch (err) {
    // Same reasoning: a server without a usable database must not look healthy.
    console.error("[startup] Could not prepare the database:", err);
    process.exit(1);
  }
  if (result.status === "created") {
    console.info(
      `[startup] Created admin ${result.email} with password ${result.password} (must be changed at first login)`,
    );
  }
}
