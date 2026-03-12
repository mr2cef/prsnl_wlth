---
phase: 19-admin-user-management
plan: "04"
subsystem: auth
tags: [better-auth, react, radix-ui, session, typescript]

# Dependency graph
requires:
  - phase: 19-admin-user-management
    provides: Admin reset password server action and ForcedPasswordChangeModal component

provides:
  - Admin reset password dialog that stays open during async reset and shows temp password
  - mustChangePassword registered in Better Auth additionalFields so field appears in session.user
  - Layout reads mustChangePassword without as-any cast

affects: [auth, session, admin]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Use regular Button (not AlertDialogAction) for async confirm actions in Radix AlertDialog to prevent premature auto-close"
    - "Register custom Prisma user fields in Better Auth user.additionalFields to expose them in session.user type"

key-files:
  created: []
  modified:
    - src/components/admin-reset-password-dialog.tsx
    - src/lib/auth.ts
    - src/app/(app)/layout.tsx

key-decisions:
  - "AlertDialogAction replaced with Button for async confirm — Radix's AlertDialogAction always fires onOpenChange(false) on click before the async handler completes"
  - "mustChangePassword registered with input: false — it is a server-only flag, not settable via user-submitted form data"

patterns-established:
  - "AlertDialog with async confirm: use Button, not AlertDialogAction, so Radix does not auto-close before state transition"
  - "Better Auth additionalFields pattern: type + defaultValue + input for boolean server flags"

requirements-completed: [ADMIN-05]

# Metrics
duration: 2min
completed: 2026-03-11
---

# Phase 19 Plan 04: Fix Password Flow UAT Bugs Summary

**Radix AlertDialogAction replaced with Button to keep reset dialog open during async reset; mustChangePassword registered in Better Auth additionalFields so forced-change modal renders correctly**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-03-11T21:27:31Z
- **Completed:** 2026-03-11T21:29:11Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Admin reset password dialog now stays open while the server action runs, transitions to show the temporary password with copy button after completion
- mustChangePassword field registered in Better Auth config so it is included in session.user and properly typed
- Removed `as any` cast in layout.tsx — TypeScript now infers mustChangePassword directly from the Better Auth session type
- ForcedPasswordChangeModal will render when mustChangePassword is true in the database

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix admin reset password dialog to stay open during async reset** - `54689ea` (fix)
2. **Task 2: Register mustChangePassword in Better Auth config and remove as-any cast** - `1318884` (fix)

## Files Created/Modified

- `src/components/admin-reset-password-dialog.tsx` - Removed AlertDialogAction import; replaced with Button for the confirm action
- `src/lib/auth.ts` - Added user.additionalFields.mustChangePassword (boolean, defaultValue false, input false)
- `src/app/(app)/layout.tsx` - Removed (session?.user as any) cast; reads mustChangePassword directly from typed session

## Decisions Made

- AlertDialogAction replaced with Button: Radix's AlertDialogAction unconditionally fires `onOpenChange(false)` on click, which closes the dialog before the async server action completes. Using a plain Button gives full control over when the dialog closes.
- `input: false` on the additionalFields entry: this field is set server-side only (admin reset flow), never from user form input. Marking it false prevents Better Auth from accepting it in any user-submitted payload.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Both UAT-reported password flow bugs are resolved
- Admin can complete a full password reset cycle: confirm -> loading -> see temp password -> copy -> done
- Users with mustChangePassword=true will see the blocking forced-change modal on next page load
- Ready to proceed to Phase 20 (bug fixes) or further UAT

---
*Phase: 19-admin-user-management*
*Completed: 2026-03-11*
