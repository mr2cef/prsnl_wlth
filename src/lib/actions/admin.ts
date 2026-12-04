"use server";

import { randomBytes } from "crypto";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assertAdmin } from "@/lib/session";

export async function adminCreateUser(
  formData: FormData,
): Promise<{ success: true; tempPassword: string }> {
  // Server-side admin check
  await assertAdmin();

  const email = formData.get("email") as string;
  const name = formData.get("name") as string;

  if (!email || !name) {
    throw new Error("Email and name are required");
  }

  // Auto-generate a 12-char URL-safe temporary password
  const tempPassword = randomBytes(9).toString("base64url");

  try {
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
    return { success: true, tempPassword };
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : "Failed to create user");
  }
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

export async function adminDeleteUser(userId: string): Promise<{ success: true }> {
  const admin = await assertAdmin();

  if (userId === admin.id) {
    throw new Error("Cannot delete your own account");
  }

  try {
    await auth.api.revokeUserSessions({
      headers: await headers(),
      body: { userId },
    });
  } catch {
    // Ignore errors from revoking sessions — proceed with deletion
  }

  await auth.api.removeUser({
    headers: await headers(),
    body: { userId },
  });

  revalidatePath("/admin/users");
  return { success: true };
}

export async function adminResetUserPassword(userId: string): Promise<{ tempPassword: string }> {
  await assertAdmin();

  const tempPassword = randomBytes(9).toString("base64url");

  await auth.api.setUserPassword({
    headers: await headers(),
    body: { userId, newPassword: tempPassword },
  });

  await auth.api.revokeUserSessions({
    headers: await headers(),
    body: { userId },
  });

  await prisma.user.update({
    where: { id: userId },
    data: { mustChangePassword: true },
  });

  revalidatePath("/admin/users");
  return { tempPassword };
}
