"use server";

import { randomBytes } from "crypto";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertAdmin, assertPasswordConfirmed } from "@/lib/session";

/**
 * A Server Action result. Errors are returned, not thrown: in production Next.js
 * replaces the message of a thrown error, so the admin would not see why it failed.
 */
type Result<T> = T | { error: string };

async function attempt<T>(fallback: string, run: () => Promise<T>): Promise<Result<T>> {
  try {
    return await run();
  } catch (err) {
    return { error: err instanceof Error && err.message ? err.message : fallback };
  }
}

export async function adminCreateUser(formData: FormData) {
  return attempt("Failed to create user", async () => {
    await assertAdmin();
    const email = formData.get("email");
    const name = formData.get("name");
    if (typeof email !== "string" || typeof name !== "string" || !email || !name) {
      throw new Error("Email and name are required");
    }

    // A 12-character URL-safe temporary password
    const tempPassword = randomBytes(9).toString("base64url");
    // Set the flag on creation, so a user can never exist without it
    await auth.api.createUser({
      body: {
        email,
        name,
        password: tempPassword,
        role: "user",
        data: { mustChangePassword: true },
      },
    });
    revalidatePath("/admin/users");
    return { tempPassword };
  });
}

export async function adminGetUserDataCounts(
  userId: string,
): Promise<{ depotCount: number; transactionCount: number; watchlistCount: number }> {
  await assertAdmin();

  const [depotCount, transactionCount, watchlistCount] = await Promise.all([
    prisma.depot.count({ where: { ownerId: userId } }),
    prisma.transaction.count({ where: { depot: { ownerId: userId } } }),
    prisma.watchlistEntry.count({ where: { userId } }),
  ]);

  return { depotCount, transactionCount, watchlistCount };
}

export async function adminDeleteUser(userId: string) {
  return attempt("Failed to delete user", async () => {
    const admin = await assertAdmin();
    if (userId === admin.id) throw new Error("Cannot delete your own account");

    // Deletion goes on even if revoking the sessions fails
    await auth.api
      .revokeUserSessions({ headers: await headers(), body: { userId } })
      .catch(() => {});
    await auth.api.removeUser({ headers: await headers(), body: { userId } });
    revalidatePath("/admin/users");
    return { deleted: true as const };
  });
}

export async function adminResetUserPassword(userId: string) {
  return attempt("Failed to reset password", async () => {
    await assertAdmin();
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    // Otherwise a stolen session could give itself a password it knows
    if (target?.role === "admin") await assertPasswordConfirmed();
    const tempPassword = randomBytes(9).toString("base64url");
    await auth.api.setUserPassword({
      headers: await headers(),
      body: { userId, newPassword: tempPassword },
    });
    await auth.api.revokeUserSessions({ headers: await headers(), body: { userId } });
    await prisma.user.update({ where: { id: userId }, data: { mustChangePassword: true } });
    revalidatePath("/admin/users");
    return { tempPassword };
  });
}
