"use client";

import { Menu, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AppLink } from "@/components/app-link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** A sidebar entry: a link, or an action such as "Sign out". */
export type NavEntry = { label: string; icon: LucideIcon } & (
  { href: string; onClick?: never } | { onClick: () => void; href?: never }
);

function NavItem({
  entry,
  touch,
  onNavigate,
}: {
  entry: NavEntry;
  touch: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = entry.href !== undefined && pathname.startsWith(entry.href);
  const className = cn(
    "flex w-full items-center gap-3 rounded-md px-3 text-sm transition-colors",
    touch ? "min-h-11 py-3" : "py-2",
    active
      ? "border-l-2 border-brand bg-accent pl-[10px] text-foreground"
      : "text-muted-foreground hover:bg-accent hover:text-foreground",
  );
  const content = (
    <>
      <entry.icon className="h-4 w-4" aria-hidden />
      {entry.label}
    </>
  );
  if (entry.href !== undefined) {
    return (
      <AppLink
        href={entry.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={className}
      >
        {content}
      </AppLink>
    );
  }
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onNavigate?.();
        entry.onClick();
      }}
    >
      {content}
    </button>
  );
}

function NavList({
  entries,
  touch,
  onNavigate,
}: {
  entries: NavEntry[];
  touch: boolean;
  onNavigate?: () => void;
}) {
  return entries.map((entry) => (
    <NavItem key={entry.label} entry={entry} touch={touch} onNavigate={onNavigate} />
  ));
}

/**
 * App frame: sidebar on desktop, top bar with a sheet on mobile. The same entries
 * render in both; `footer` sits at the bottom of the sidebar.
 */
export function SidebarShell({
  title,
  nav,
  footer,
  children,
}: {
  title: string;
  nav: NavEntry[];
  footer: NavEntry[];
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <div className="flex h-[100dvh] bg-background">
      <aside className="hidden w-56 flex-col border-r border-border bg-sidebar md:flex">
        <div className="flex h-14 items-center border-b border-border px-4">
          <span className="font-semibold">{title}</span>
        </div>
        <nav className="flex-1 space-y-0.5 p-2">
          <NavList entries={nav} touch={false} />
        </nav>
        <div className="space-y-0.5 border-t border-border p-2">
          <NavList entries={footer} touch={false} />
        </div>
      </aside>

      {/* relative: absolutely positioned children, like the hidden inputs of switches and
          selects, would otherwise make the whole page scroll */}
      <main className="relative flex-1 overflow-auto">
        <div className="sticky top-0 z-10 flex h-14 items-center border-b border-border bg-background px-4 md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className="h-11 w-11"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <span className="ml-3 font-semibold">{title}</span>
        </div>
        {children}
      </main>

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="flex w-64 flex-col gap-0 p-0">
          <SheetHeader className="h-14 flex-row items-center space-y-0 border-b border-border px-4">
            <SheetTitle className="font-semibold">{title}</SheetTitle>
          </SheetHeader>
          <nav className="flex-1 space-y-0.5 p-2">
            <NavList entries={nav} touch onNavigate={closeMenu} />
          </nav>
          <div className="space-y-0.5 border-t border-border p-2">
            <NavList entries={footer} touch onNavigate={closeMenu} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
