---
phase: 19-admin-user-management
plan: 03
subsystem: auth
tags: [password-reset, better-auth, admin, forced-change, password-strength]

# Dependency graph
requires:
  - phase: 19-admin-user-management/19-01
    provides: AppShell structure, admin layout reading mustChangePassword from session
  - phase: 19-admin-user-management/19-02
    provides: AdminUserTable with resetTarget state, admin server action patterns

provides:
  - Admin password reset with auto-generated temp password shown once with copy button
  - User self-service password change dialog in app sidebar
  - Forced password change modal that blocks app access until password is changed
  - Shared PasswordStrengthBar component for weak/medium/strong visual feedback
  - adminResetUserPassword server action (revokes sessions, sets flag, returns temp password)
  - clearMustChangePassword server action

affects: [future-auth-features, password-policies]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Two-state dialog pattern (confirm -> result) for destructive admin actions
    - ForcedPasswordChangeModal rendered outside AppShell in layout for full overlay coverage
    - Better Auth client changePassword API for client-side password changes
    - Better Auth admin API setUserPassword/revokeUserSessions for server-side admin resets

key-files:
  created:
    - src/components/password-strength-bar.tsx
    - src/components/admin-reset-password-dialog.tsx
    - src/components/change-password-dialog.tsx
    - src/components/forced-password-change-modal.tsx
    - src/lib/actions/auth.ts
  modified:
    - src/lib/actions/admin.ts
    - src/components/admin-user-table.tsx
    - src/components/app-shell.tsx
    - src/app/(app)/layout.tsx

key-decisions:
  - "ForcedPasswordChangeModal renders from layout (outside AppShell), not from AppShell — ensures full overlay coverage without prop threading"
  - "Forced change uses revokeOtherSessions: true; self-service change uses false"
  - "After forced change: clearMustChangePassword() + router.refresh() to reload session and unmount modal"

patterns-established:
  - "Two-state AlertDialog (confirm -> result) pattern for admin actions that return sensitive data"
  - "PasswordStrengthBar: shared component with weak/medium/strong 3-segment visual"

requirements-completed: [ADMIN-05]

# Metrics
duration: 25min
completed: 2026-03-06
---

# Phase 19 Plan 03: Password Management Summary

**Full password management lifecycle: admin temp-password reset with AlertDialog, user self-service change from sidebar, and forced-change blocking modal — all with shared PasswordStrengthBar**

## Performance

- **Duration:** 25 min
- **Started:** 2026-03-06T22:07:09Z
- **Completed:** 2026-03-06T22:32:00Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- Admin can reset any user's password: generates a 12-char base64url temp password, sets it via Better Auth API, revokes all sessions, flags mustChangePassword, and displays the password once with a copy button
- Users can change their password anytime via the "Change Password" button in the app sidebar (desktop and mobile), with real-time password strength feedback
- Users flagged with mustChangePassword see a blocking, undismissable modal on every page until they set a new password — after which the flag is cleared and the session refreshed

## Task Commits

Each task was committed atomically:

1. **Task 1: Password strength bar + server actions for reset and clear flag** - `3d36a00` (feat)
2. **Task 2: Create dialog components (reset, self-change, forced-change)** - `8e79911` (feat)
3. **Task 3: Wire dialogs to admin table, app shell, and layout** - `ef1e200` (feat)

## Files Created/Modified

- `src/components/password-strength-bar.tsx` - Shared 3-segment strength bar with weak/medium/strong states
- `src/components/admin-reset-password-dialog.tsx` - AlertDialog with confirm -> temp password result flow
- `src/components/change-password-dialog.tsx` - Self-service dialog with current/new/confirm fields and strength bar
- `src/components/forced-password-change-modal.tsx` - Blocking Dialog (no close button, open=true) with refresh on success
- `src/lib/actions/auth.ts` - clearMustChangePassword server action
- `src/lib/actions/admin.ts` - Added adminResetUserPassword action
- `src/components/admin-user-table.tsx` - Wired AdminResetPasswordDialog to reset menu item
- `src/components/app-shell.tsx` - Added Change Password button to desktop sidebar and mobile sheet
- `src/app/(app)/layout.tsx` - Render ForcedPasswordChangeModal outside AppShell when mustChangePassword

## Decisions Made

- ForcedPasswordChangeModal renders from layout (outside AppShell) — ensures it overlays the entire app without threading mustChangePassword through AppShell props
- Forced change: `revokeOtherSessions: true`; self-service: `revokeOtherSessions: false` — admin resets are security events, self-change is not
- After forced change: `clearMustChangePassword()` then `router.refresh()` causes the server component layout to re-read the session and unmount the modal

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Cleanup] Removed unused mustChangePassword prop from AppShell**
- **Found during:** Task 3 (wiring layout)
- **Issue:** Plan 01 had added a mustChangePassword prop to AppShell that was no longer needed once the modal moved to the layout
- **Fix:** Removed the prop signature and the `_mustChangePassword` destructuring
- **Files modified:** src/components/app-shell.tsx
- **Verification:** tsc --noEmit clean
- **Committed in:** ef1e200 (Task 3 commit)

---

**Total deviations:** 1 auto-fixed (cleanup)
**Impact on plan:** Minor cleanup, no scope creep.

## Issues Encountered

None — all three tasks executed cleanly, TypeScript passed without errors, and full build succeeded.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 19 (Admin User Management) is now complete: admin page, user table, create/delete dialogs, and full password reset flow
- Ready for Phase 20 (Bug Fixes) or Phase 21 (Documentation)

---
*Phase: 19-admin-user-management*
*Completed: 2026-03-06*
