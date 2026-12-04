"use client";

import {
  BarChart2,
  Bookmark,
  Briefcase,
  CalendarDays,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Shield,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ChangePasswordDialog } from "@/components/change-password-dialog";
import { SidebarShell, type NavEntry } from "@/components/sidebar-shell";
import { authClient } from "@/lib/auth-client";

const NAV: NavEntry[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots", label: "Depots", icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
  { href: "/stocks", label: "Stocks", icon: BarChart2 },
];

export function AppShell({ children, isAdmin }: { children: React.ReactNode; isAdmin?: boolean }) {
  const router = useRouter();
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const footer: NavEntry[] = [
    { label: "Change password", icon: KeyRound, onClick: () => setChangePasswordOpen(true) },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: Shield }] : []),
    { label: "Sign out", icon: LogOut, onClick: handleSignOut },
  ];

  return (
    <>
      <SidebarShell title="Depot Manager" nav={NAV} footer={footer}>
        {children}
      </SidebarShell>
      <ChangePasswordDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
    </>
  );
}
