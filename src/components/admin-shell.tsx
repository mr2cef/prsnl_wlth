"use client";

import { ArrowLeft, DatabaseBackup, Users } from "lucide-react";

import { PasswordConfirmProvider } from "@/components/password-confirm";
import { SidebarShell } from "@/components/sidebar-shell";

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarShell
      title="Admin"
      nav={[
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/backups", label: "Backups", icon: DatabaseBackup },
      ]}
      footer={[{ href: "/dashboard", label: "Back to app", icon: ArrowLeft }]}
    >
      <PasswordConfirmProvider>{children}</PasswordConfirmProvider>
    </SidebarShell>
  );
}
