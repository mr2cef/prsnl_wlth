"use client";

import { ArrowLeft, Users } from "lucide-react";

import { SidebarShell } from "@/components/sidebar-shell";

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarShell
      title="Admin"
      nav={[{ href: "/admin/users", label: "Users", icon: Users }]}
      footer={[{ href: "/dashboard", label: "Back to app", icon: ArrowLeft }]}
    >
      {children}
    </SidebarShell>
  );
}
