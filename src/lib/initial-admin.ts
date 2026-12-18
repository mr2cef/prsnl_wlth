import { randomBytes, randomUUID } from "node:crypto";

import { hashPassword } from "better-auth/crypto";

import type { PrismaClient } from "@/generated/prisma/client";

export const INITIAL_ADMIN_EMAIL = "admin@depot.local";

interface EnsureAdminOptions {
  /** Without a password a random one is generated and returned. */
  password?: string;
  /** Sets this password on the existing initial admin instead of doing nothing. */
  reset?: boolean;
}

type EnsureAdminResult =
  { status: "skipped" } | { status: "created" | "reset"; email: string; password: string };

/**
 * Creates the initial admin on an empty database, with `mustChangePassword` so
 * the setup password never stays in use. Does nothing once any user exists, so
 * demoting or deleting admins later never brings a new one back.
 *
 * With `reset`, sets the password of `INITIAL_ADMIN_EMAIL` instead and ends its
 * sessions; fails if that user or its password login does not exist.
 */
export async function ensureAdmin(
  prisma: PrismaClient,
  { password = randomBytes(12).toString("base64url"), reset = false }: EnsureAdminOptions = {},
): Promise<EnsureAdminResult> {
  const now = new Date();

  if (reset) {
    const admin = await prisma.user.findUnique({
      where: { email: INITIAL_ADMIN_EMAIL },
      include: { accounts: { where: { providerId: "credential" }, select: { id: true } } },
    });
    const account = admin?.accounts[0];
    if (!admin || !account) throw new Error(`No password login for ${INITIAL_ADMIN_EMAIL}`);
    const hashed = await hashPassword(password);
    await prisma.$transaction([
      prisma.account.update({
        where: { id: account.id },
        data: { password: hashed, updatedAt: now },
      }),
      prisma.user.update({
        where: { id: admin.id },
        data: { mustChangePassword: true, updatedAt: now },
      }),
      // Whoever knew the old password must not stay logged in.
      prisma.session.deleteMany({ where: { userId: admin.id } }),
    ]);
    return { status: "reset", email: admin.email, password };
  }

  if ((await prisma.user.count()) > 0) return { status: "skipped" };

  const hashed = await hashPassword(password);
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
