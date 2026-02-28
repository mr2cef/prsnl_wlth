---
phase: 01-foundation
plan: "03"
subsystem: ui
tags: [nextjs, next-themes, dark-mode, tailwind, shadcn, layout, route-groups, typescript]

# Dependency graph
requires:
  - phase: 01-foundation/01-01
    provides: "shadcn/ui components (Button), lucide-react, next-themes installed, src/lib/utils.ts"
  - phase: 01-foundation/01-02
    provides: "authClient from src/lib/auth-client.ts for AppShell sign-out"
provides:
  - "Root layout with ThemeProvider wrapping entire app (dark mode by default, no FOUC)"
  - "src/components/theme-provider.tsx: next-themes wrapper with defaultTheme=dark, enableSystem=false"
  - "src/app/(app)/layout.tsx: protected route group layout using AppShell sidebar"
  - "src/app/(auth)/layout.tsx: minimal centered layout for login/auth pages"
  - "src/components/app-shell.tsx: sidebar with Dashboard/Depots nav links and sign-out button"
  - "Placeholder pages: /dashboard and /login"
affects: [02-depot-ui, 03-depot-core, 04-market-data, 05-analytics, 06-watchlist, 07-dcf, 08-dividends]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "next-themes ThemeProvider wraps entire app in root layout with attribute='class', defaultTheme='dark', enableSystem=false"
    - "Route group pattern: (app) group gets AppShell sidebar, (auth) group gets minimal centered layout"
    - "suppressHydrationWarning on <html> element is required when using next-themes to avoid React hydration mismatch"
    - "All UI tokens use shadcn/ui CSS variables (bg-background, border-border, text-foreground, text-muted-foreground) — never hardcoded hex colors"

key-files:
  created:
    - "src/components/theme-provider.tsx"
    - "src/app/(app)/layout.tsx"
    - "src/app/(auth)/layout.tsx"
    - "src/components/app-shell.tsx"
    - "src/app/(app)/dashboard/page.tsx"
    - "src/app/(auth)/login/page.tsx"
  modified:
    - "src/app/layout.tsx"
    - "src/app/page.tsx"

key-decisions:
  - "enableSystem=false: dark mode is enforced regardless of OS preference — this app is always dark per UI-01"
  - "disableTransitionOnChange on ThemeProvider to prevent CSS transition flash when dark class applied server-side"
  - "AppShell is 'use client' component (uses usePathname and useRouter for active state and sign-out navigation)"
  - "Root redirect src/app/page.tsx redirects to /dashboard which proxy.ts then redirects to /login when unauthenticated"

patterns-established:
  - "Layout split pattern: (app) group = sidebar shell, (auth) group = minimal centered — all protected pages automatically get sidebar"
  - "shadcn/ui token usage: bg-background, text-foreground, text-muted-foreground, border-border, bg-accent, text-accent-foreground — never raw colors"
  - "AppShell sign-out: authClient.signOut() + router.push('/login') + router.refresh() for full session teardown"

requirements-completed: [UI-01]

# Metrics
duration: 5min
completed: 2026-02-22
---

# Phase 1 Plan 3: Dark Mode Layout and App Shell Summary

**next-themes ThemeProvider with dark-mode-by-default wrapping entire app, route-group split giving protected pages a sidebar shell and auth pages a minimal centered layout**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-02-22T21:28:53Z
- **Completed:** 2026-02-22T21:33:00Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Root layout updated with ThemeProvider (defaultTheme="dark", enableSystem=false) — no FOUC on initial load
- Route group split: (app) for protected pages (sidebar), (auth) for login pages (minimal centered)
- AppShell sidebar with Dashboard/Depots nav links (active state via usePathname) and sign-out button
- All UI tokens use shadcn/ui CSS variables — no hardcoded colors
- Dev server verified: /login returns 200, root / redirects correctly through proxy to /login

## Task Commits

Each task was committed atomically:

1. **Task 1: Root layout with ThemeProvider and next-themes dark mode** - `4c6908c` (feat)
2. **Task 2: App shell layout and auth layout with route group structure** - `3e4ad69` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `src/components/theme-provider.tsx` - "use client" next-themes wrapper component with defaultTheme=dark
- `src/app/layout.tsx` - Root layout with ThemeProvider, suppressHydrationWarning on html, Inter font
- `src/app/(app)/layout.tsx` - Protected route group layout wrapping content in AppShell
- `src/app/(auth)/layout.tsx` - Minimal centered layout (min-h-screen flex items-center justify-center)
- `src/components/app-shell.tsx` - Sidebar navigation with Dashboard/Depots links, active state, sign-out
- `src/app/page.tsx` - Root redirect to /dashboard (proxy redirects to /login when unauthenticated)
- `src/app/(app)/dashboard/page.tsx` - Placeholder dashboard page
- `src/app/(auth)/login/page.tsx` - Placeholder login page (Plan 05 will implement the full form)

## Decisions Made
- **enableSystem=false:** Dark mode is always on, never following OS preference. UI-01 requires dark by default with no escape hatch at this stage.
- **suppressHydrationWarning on html:** Required by next-themes — the dark class is applied client-side which creates a server/client mismatch React would otherwise warn about.
- **disableTransitionOnChange:** Prevents a CSS animation flash when next-themes applies the dark class on initial client render.
- **AppShell is "use client":** usePathname (active nav highlighting) and useRouter (programmatic navigation on sign-out) require client component context.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Next.js dev lock file conflict during verification (another dev instance was running from Plan 02 verification). Removed `.next/dev/lock` and re-verified. Not a code issue.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Dark mode layout fully established — all future pages get consistent dark styling automatically
- AppShell sidebar is in place but navigation items (/depots) will 404 until Plan 03-core implements those routes
- Login page is a placeholder — Plan 05 implements the actual Better Auth login form
- Ready for Phase 1 Plan 4: depots CRUD (will render inside the AppShell)

---
*Phase: 01-foundation*
*Completed: 2026-02-22*

## Self-Check: PASSED

- FOUND: src/components/theme-provider.tsx
- FOUND: src/app/layout.tsx
- FOUND: src/app/(app)/layout.tsx
- FOUND: src/app/(auth)/layout.tsx
- FOUND: src/components/app-shell.tsx
- FOUND: src/app/page.tsx
- FOUND: src/app/(app)/dashboard/page.tsx
- FOUND: src/app/(auth)/login/page.tsx
- FOUND: .planning/phases/01-foundation/01-03-SUMMARY.md
- FOUND commit: 4c6908c (Task 1)
- FOUND commit: 3e4ad69 (Task 2)
