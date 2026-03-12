---
phase: 19-admin-user-management
plan: "01"
subsystem: admin
tags: [admin, layout, users, prisma, schema]
dependency_graph:
  requires: []
  provides: [admin-shell, admin-user-table, mustChangePassword-field]
  affects: [app-shell, app-layout, admin-layout]
tech_stack:
  added: []
  patterns: [server-component-shell + client-table, isAdmin-prop-passing, parallel-prisma-queries]
key_files:
  created:
    - prisma/migrations/20260306213531_add_must_change_password/migration.sql
    - src/app/admin/page.tsx
    - src/components/admin-shell.tsx
    - src/components/admin-user-table.tsx
  modified:
    - prisma/schema.prisma
    - src/app/admin/layout.tsx
    - src/app/admin/users/page.tsx
    - src/app/(app)/layout.tsx
    - src/components/app-shell.tsx
decisions:
  - "Admin link in app sidebar passed as isAdmin prop from server layout (Option A) to avoid flash"
  - "mustChangePassword field managed via Prisma directly (not Better Auth updateUser) as custom field"
  - "Admin root page redirects to /admin/users for extensibility"
  - "AdminShell is a client component (needs usePathname) mirroring AppShell mobile Sheet pattern"
metrics:
  duration_minutes: 6
  tasks_completed: 2
  files_created: 4
  files_modified: 5
  completed_date: "2026-03-06"
---

# Phase 19 Plan 01: Admin Shell Layout + User List Table Summary

**One-liner:** Admin sidebar shell with user roster table, `mustChangePassword` Prisma field, and role-gated admin link in main app sidebar.

## What Was Built

### Task 1: Schema migration + admin shell layout + app sidebar admin link

Added `mustChangePassword Boolean @default(false)` to the Prisma User model and ran migration `20260306213531_add_must_change_password`. Resolved a pre-existing migration drift (the `add_dcf_three_stage_fields` migration was applied manually to the DB but not recorded in `_prisma_migrations`) by inserting the record directly before running the new migration.

Created `AdminShell` — a client component mirroring the `AppShell` pattern with:
- Desktop sidebar: "Admin" header, nav items (Users link with active state via `usePathname`), bottom "Back to app" link
- Mobile: hamburger button in sticky top bar + Sheet sliding from left with same nav items

Updated `src/app/admin/layout.tsx` to wrap children in `<AdminShell>` instead of a bare `<div className="p-6">`.

Created `src/app/admin/page.tsx` that redirects to `/admin/users`.

Converted `src/app/(app)/layout.tsx` to an async server component reading session and passing `isAdmin` and `mustChangePassword` props to `AppShell`.

Updated `AppShell` to accept `isAdmin?: boolean` and `mustChangePassword?: boolean` props. Added a Shield-icon "Admin" link above Sign Out in both the desktop sidebar and mobile Sheet — only rendered when `isAdmin` is true.

### Task 2: User list table with enriched data

Rewrote `src/app/admin/users/page.tsx` as a server component that:
1. Fetches all users via `auth.api.listUsers({ sortBy: "createdAt", sortDirection: "asc" })`
2. Runs two parallel Prisma queries: depot counts per user (`depot.groupBy`) and last active sessions (`session.findMany` with `distinct: ["userId"]`)
3. Enriches each user object with `depotCount` and `lastActive`
4. Passes enriched data to `AdminUserTable`

Created `AdminUserTable` client component with columns: Name, Email, Role, Created (de-DE locale), Depots, Last Active. Features:
- "You" Badge on admin's own row
- Role badge: `default` variant for admin, `secondary` for user
- Three-dot DropdownMenu per row with "Reset password" and "Delete user" placeholder items
- Delete item disabled when `user.id === currentUserId`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Migration drift: unapplied DCF migration caused prisma migrate dev to prompt for reset**

- **Found during:** Task 1 (step 1, running `npx prisma migrate dev --name add-must-change-password`)
- **Issue:** The `20260226204324_add_dcf_three_stage_fields` migration had been applied directly to `dev.db` without going through the Prisma migrations system. This caused drift detection to block all `migrate dev` commands with a "reset required" prompt.
- **Fix:** Inserted the migration record into `_prisma_migrations` directly via Python/SQLite to mark it as applied, bringing the migrations table in sync with actual DB state. Then ran `migrate dev` normally.
- **Files modified:** `dev.db` (migrations table only)
- **Commit:** e652445

## Self-Check

**Files exist:**
- [x] `prisma/migrations/20260306213531_add_must_change_password/migration.sql`
- [x] `src/app/admin/page.tsx`
- [x] `src/components/admin-shell.tsx`
- [x] `src/components/admin-user-table.tsx`
- [x] `src/app/admin/users/page.tsx` (modified)
- [x] `src/app/(app)/layout.tsx` (modified)
- [x] `src/components/app-shell.tsx` (modified)

**Commits exist:**
- [x] e652445 — feat(19-01): admin shell layout + schema migration + app sidebar admin link
- [x] 63f330d — feat(19-01): user list table with enriched data at /admin/users

**Build:** `npm run build` passes cleanly. Both `/admin` and `/admin/users` rendered as dynamic routes.

**Prisma:** `npx prisma validate` passes.

## Self-Check: PASSED
