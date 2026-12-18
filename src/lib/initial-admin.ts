import { randomBytes, randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";

import type { PrismaClient } from "@/generated/prisma/client";

export const INITIAL_ADMIN_EMAIL = "admin@depot.local";

interface EnsureAdminOptions {
  /** Without a password a random one is generated and returned. */
  password?: string;
  /** Sets this password on an existing admin instead of doing nothing. */
  reset?: boolean;
}

type EnsureAdminResult =
  | { status: "exists"; email: string }
  | { status: "created" | "reset"; email: string; password: string };

/**
 * Creates the first admin if there is none, with `mustChangePassword` so the
 * password from the setup never stays in use. Idempotent: an existing admin is
 * left alone unless `reset` is set.
 */
export async function ensureAdmin(
  prisma: PrismaClient,
  { password = randomBytes(12).toString("base64url"), reset = false }: EnsureAdminOptions = {},
): Promise<EnsureAdminResult> {
  const existing = await prisma.user.findFirst({ where: { role: "admin" } });
  if (existing && !reset) return { status: "exists", email: existing.email };

  const hashed = await hashPassword(password);
  const now = new Date();

  if (existing) {
    await prisma.$transaction([
      prisma.account.updateMany({
        where: { userId: existing.id, providerId: "credential" },
        data: { password: hashed, updatedAt: now },
      }),
      prisma.user.update({
        where: { id: existing.id },
        data: { mustChangePassword: true, updatedAt: now },
      }),
      // Whoever knew the old password must not stay logged in.
      prisma.session.deleteMany({ where: { userId: existing.id } }),
    ]);
    return { status: "reset", email: existing.email, password };
  }

  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: INITIAL_ADMIN_EMAIL,
      name: "Admin",
      emailVerified: true,
      role: "admin",
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password: hashed,
          createdAt: now,
          updatedAt: now,
        },
      },
    },
  });
  return { status: "created", email: INITIAL_ADMIN_EMAIL, password };
}
