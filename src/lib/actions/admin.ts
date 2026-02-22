"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

export async function adminCreateUser(formData: FormData) {
  // Server-side admin check
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    throw new Error("Unauthorized");
  }

  if (session.user.role !== "admin") {
    throw new Error("Admin access required");
  }

  const email = formData.get("email") as string;
  const name = formData.get("name") as string;
  const password = formData.get("password") as string;

  if (!email || !name || !password) {
    throw new Error("Email, name, and password are all required");
  }

  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }

  try {
    const user = await auth.api.createUser({
      body: {
        email,
        name,
        password,
        role: "user",
      },
    });

    revalidatePath("/admin/users");
    return { success: true, user };
  } catch (err) {
    throw new Error(
      err instanceof Error ? err.message : "Failed to create user"
    );
  }
}
