import { AdminShell } from "@/components/admin-shell";
import { PasswordChangeDialog } from "@/components/password-change-dialog";
import { requireAdmin } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  // Admin actions refuse a temporary password, as the API does
  if (admin.mustChangePassword) return <PasswordChangeDialog required />;

  return <AdminShell>{children}</AdminShell>;
}
