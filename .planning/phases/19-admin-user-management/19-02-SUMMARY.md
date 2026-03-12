---
phase: 19-admin-user-management
plan: "02"
subsystem: admin
tags: [admin, create-user, delete-user, dialog, server-actions]
dependency_graph:
  requires: [admin-shell, admin-user-table, mustChangePassword-field]
  provides: [admin-create-user-flow, admin-delete-user-flow]
  affects: [admin-user-table]
tech_stack:
  added: []
  patterns: [form-action-pattern, two-state-dialog, type-to-confirm-delete, auto-generated-password]
key_files:
  created:
    - src/components/admin-create-user-dialog.tsx
    - src/components/admin-delete-user-dialog.tsx
  modified:
    - src/lib/actions/admin.ts
    - src/components/admin-user-table.tsx
decisions:
  - "Auto-generate temp password via randomBytes(9).toString('base64url') — 12-char URL-safe, never from form input"
  - "Prisma client regenerated (was not up-to-date with mustChangePassword field after Plan 01 migration)"
  - "adminDeleteUser silently swallows revokeUserSessions errors then proceeds — user deletion is the important step"
  - "resetTarget state added to AdminUserTable as unused placeholder for Plan 03"
metrics:
  duration_minutes: 2
  tasks_completed: 2
  files_created: 2
  files_modified: 2
  completed_date: "2026-03-06"
---

# Phase 19 Plan 02: Create + Delete User Dialogs Summary

**One-liner:** Admin create-user dialog with auto-generated temp password shown once, and type-username delete confirmation dialog with impact counts — both wired into the user table.

## What Was Built

### Task 1: Server actions for create (update) and delete user

Updated `adminCreateUser` in `src/lib/actions/admin.ts`:
- Removed password from FormData requirements (only name + email needed)
- Auto-generates a 12-char URL-safe temporary password using `randomBytes(9).toString("base64url")`
- After `auth.api.createUser` succeeds, calls `prisma.user.update` to set `mustChangePassword: true`
- Returns `{ success: true, tempPassword }` so the dialog can display it once

Added `adminGetUserDataCounts(userId)`:
- Session + role guard
- Runs three parallel Prisma queries: `depot.count`, `transaction.count` (via depot relation), `watchlistEntry.count`
- Returns `{ depotCount, transactionCount, watchlistCount }`

Added `adminDeleteUser(userId)`:
- Session + role guard
- Self-deletion guard: throws if `userId === session.user.id`
- Calls `auth.api.revokeUserSessions` (errors swallowed), then `auth.api.removeUser`
- Calls `revalidatePath("/admin/users")`, returns `{ success: true }`

### Task 2: Create user dialog + delete user dialog + wire to table

Created `src/components/admin-create-user-dialog.tsx`:
- Two render states: form (name + email inputs) and result (temp password display)
- Form submits via `form action={handleSubmit}` pattern
- Result state shows read-only monospace Input with copy-to-clipboard button (Check icon on success)
- Inline error display using `bg-destructive/10 border-destructive/20` pattern
- Full state reset on dialog close

Created `src/components/admin-delete-user-dialog.tsx`:
- Uses AlertDialog (not Dialog) for destructive confirmation UX
- Fetches data counts via `adminGetUserDataCounts` in `useEffect` when `user` prop becomes non-null
- Shows loading state while fetching, then displays formatted count string
- Requires typing exact `user.name` to enable the delete button
- Confirm button uses `bg-destructive` styling

Updated `src/components/admin-user-table.tsx`:
- Added `createDialogOpen`, `deleteTarget`, `resetTarget` state
- "Create User" button in header area (right-aligned, `size="sm"` with Plus icon)
- Dropdown "Reset password" item wires to `setResetTarget` (placeholder for Plan 03)
- Dropdown "Delete user" item wires to `setDeleteTarget` — `onClick` guard prevents triggering on own row even if somehow not disabled
- Renders `<AdminCreateUserDialog>` and `<AdminDeleteUserDialog>` at component bottom

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Prisma client not regenerated after Plan 01 migration**

- **Found during:** Task 1 verification (`npx tsc --noEmit`)
- **Issue:** TypeScript error `'mustChangePassword' does not exist in type` — the Prisma client in `src/generated/prisma/` was stale and did not include the `mustChangePassword` field added by Plan 01's migration.
- **Fix:** Ran `npx prisma generate` to regenerate the client. TypeScript then passed cleanly.
- **Files modified:** `src/generated/prisma/` (gitignored, not committed)
- **Commit:** dbd9990 (included in Task 1 commit description)

## Self-Check

**Files exist:**
- [x] `src/components/admin-create-user-dialog.tsx`
- [x] `src/components/admin-delete-user-dialog.tsx`
- [x] `src/lib/actions/admin.ts` (modified)
- [x] `src/components/admin-user-table.tsx` (modified)

**Commits exist:**
- [x] dbd9990 — feat(19-02): server actions for create (auto-pw) and delete user
- [x] 6b40e92 — feat(19-02): create/delete user dialogs + wire to admin user table

**Build:** `npm run build` passes cleanly.

## Self-Check: PASSED
