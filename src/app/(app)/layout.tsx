import { AppShell } from "@/components/app-shell";
import { PasswordChangeDialog } from "@/components/password-change-dialog";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // Nothing behind the dialog: the API refuses a temporary password anyway
  if (user.mustChangePassword) return <PasswordChangeDialog required />;

  return <AppShell isAdmin={user.role === "admin"}>{children}</AppShell>;
}
