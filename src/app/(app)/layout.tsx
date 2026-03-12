import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppShell } from "@/components/app-shell";
import { ForcedPasswordChangeModal } from "@/components/forced-password-change-modal";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  const isAdmin = session?.user?.role === "admin";
  const mustChangePassword = session?.user?.mustChangePassword ?? false;

  return (
    <>
      <AppShell isAdmin={isAdmin}>{children}</AppShell>
      {mustChangePassword && <ForcedPasswordChangeModal />}
    </>
  );
}
