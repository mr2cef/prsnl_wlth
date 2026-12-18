import { AppShell } from "@/components/app-shell";
import { PasswordChangeDialog } from "@/components/password-change-dialog";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <AppShell isAdmin={user.role === "admin"}>{children}</AppShell>
      {user.mustChangePassword && <PasswordChangeDialog required />}
    </>
  );
}
