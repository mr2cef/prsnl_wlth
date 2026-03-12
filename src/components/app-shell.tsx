"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { LayoutDashboard, Briefcase, LogOut, Menu, Bookmark, CalendarDays, BarChart2, Shield, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ChangePasswordDialog } from "@/components/change-password-dialog";


const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots", label: "Depots", icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
  { href: "/stocks", label: "Stocks", icon: BarChart2 },
];

export function AppShell({
  children,
  isAdmin,
}: {
  children: React.ReactNode;
  isAdmin?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex h-[100dvh] bg-background">
      {/* Desktop sidebar — hidden on mobile */}
      <aside className="hidden md:flex w-56 border-r border-border flex-col">
        <div className="h-14 flex items-center px-4 border-b border-border">
          <span className="font-semibold text-foreground">Depot Manager</span>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                pathname.startsWith(href)
                  ? "border-l-2 border-primary text-foreground bg-accent/30 pl-[10px]"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="p-2 border-t border-border">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground mb-1"
            onClick={() => setChangePasswordOpen(true)}
          >
            <KeyRound className="h-4 w-4" />
            Change Password
          </Button>
          {isAdmin && (
            <Link
              href="/admin"
              className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors mb-1"
            >
              <Shield className="h-4 w-4" />
              Admin
            </Link>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        {/* Mobile top bar — visible only on mobile */}
        <div className="flex md:hidden h-14 items-center px-4 border-b border-border sticky top-0 bg-background/80 backdrop-blur-md z-10">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <span className="font-semibold text-foreground ml-3">Depot Manager</span>
        </div>
        {children}
      </main>

      {/* Mobile Sheet navigation — slides in from left */}
      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-64 p-0">
          <SheetHeader className="h-14 flex-row items-center px-4 border-b border-border space-y-0">
            <SheetTitle className="font-semibold">Depot Manager</SheetTitle>
          </SheetHeader>
          <nav className="p-2 space-y-1">
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-3 rounded-md text-sm transition-colors min-h-[44px]",
                  pathname.startsWith(href)
                    ? "border-l-2 border-primary text-foreground bg-accent/30 pl-[10px]"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </nav>
          <div className="p-2 border-t border-border absolute bottom-0 left-0 right-0">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground min-h-[44px]"
              onClick={() => { setMobileMenuOpen(false); setChangePasswordOpen(true); }}
            >
              <KeyRound className="h-4 w-4" />
              Change Password
            </Button>
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 px-3 py-3 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors min-h-[44px]"
              >
                <Shield className="h-4 w-4" />
                Admin
              </Link>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground min-h-[44px]"
              onClick={() => { setMobileMenuOpen(false); handleSignOut(); }}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <ChangePasswordDialog
        open={changePasswordOpen}
        onOpenChange={setChangePasswordOpen}
      />
    </div>
  );
}
