import { AppShell } from "@/components/app-shell";
import { ForcedPasswordChangeModal } from "@/components/forced-password-change-modal";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <AppShell isAdmin={user.role === "admin"}>{children}</AppShell>
      {user.mustChangePassword && <ForcedPasswordChangeModal />}
    </>
  );
}
