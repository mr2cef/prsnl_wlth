"use server";

import { prisma } from "@/lib/prisma";
import { assertUser } from "@/lib/session";

export async function clearMustChangePassword(): Promise<{ success: true }> {
  const user = await assertUser();

  await prisma.user.update({
    where: { id: user.id },
    data: { mustChangePassword: false },
  });

  return { success: true };
}
