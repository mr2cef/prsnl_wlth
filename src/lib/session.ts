import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

async function currentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

// ─── Server components: redirect ──────────────────────────────────────────────

/**
 * The signed-in user, or a redirect to /login. With a temporary password, a redirect to
 * /change-password: checked in every page, since pages render in parallel with layouts.
 */
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password");
  return user;
}

/** For /change-password: sends users who are signed out or done to the right place. */
export async function requirePasswordChange(): Promise<void> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect("/dashboard");
}

/** The signed-in admin; other users are sent to the dashboard. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}

// ─── Server actions: throw ────────────────────────────────────────────────────

export async function assertUser() {
  const user = await currentUser();
  if (!user) throw new Error("Unauthorized");
  if (user.mustChangePassword) throw new Error("Password change required");
  return user;
}

export async function assertAdmin() {
  const user = await assertUser();
  if (user.role !== "admin") throw new Error("Admin access required");
  return user;
}
