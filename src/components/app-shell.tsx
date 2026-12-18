"use client";

import {
  BarChart2,
  Bookmark,
  Briefcase,
  CalendarDays,
  Download,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Shield,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { IosInstallDialog } from "@/components/ios-install-dialog";
import { PasswordChangeDialog } from "@/components/password-change-dialog";
import { SidebarShell, type NavEntry } from "@/components/sidebar-shell";
import { APP_NAME } from "@/lib/app-meta";
import { authClient } from "@/lib/auth-client";
import { useInstallApp } from "@/lib/use-install-app";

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
  const [iosInstallOpen, setIosInstallOpen] = useState(false);
  const install = useInstallApp();

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const installEntry: NavEntry[] =
    install.state === "prompt" || install.state === "ios"
      ? [
          {
            label: "Install app",
            icon: Download,
            onClick: () =>
              install.state === "ios" ? setIosInstallOpen(true) : void install.promptInstall(),
          },
        ]
      : [];

  const footer: NavEntry[] = [
    ...installEntry,
    { label: "Change password", icon: KeyRound, onClick: () => setChangePasswordOpen(true) },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: Shield }] : []),
    { label: "Sign out", icon: LogOut, onClick: handleSignOut },
  ];

  return (
    <>
      <SidebarShell title={APP_NAME} nav={NAV} footer={footer}>
        {children}
      </SidebarShell>
      <PasswordChangeDialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen} />
      <IosInstallDialog open={iosInstallOpen} onOpenChange={setIosInstallOpen} />
    </>
  );
}
