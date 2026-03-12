---
status: diagnosed
phase: 19-admin-user-management
source: 19-01-SUMMARY.md, 19-02-SUMMARY.md, 19-03-SUMMARY.md
started: 2026-03-11T21:05:00Z
updated: 2026-03-11T21:12:00Z
---

## Current Test
<!-- OVERWRITE each test - shows where we are -->

[testing complete]

## Tests

### 1. Admin Link in App Sidebar
expected: As an admin user, the main app sidebar shows a Shield-icon "Admin" link above the "Sign Out" button — both on desktop sidebar and mobile hamburger menu. Non-admin users should NOT see this link.
result: pass

### 2. Admin Shell Layout
expected: Clicking the Admin link navigates to /admin. The admin area has its own sidebar with an "Admin" header, a "Users" nav item with active state highlighting, and a "Back to app" link at the bottom. On mobile, a hamburger button opens a slide-out sheet with the same nav items.
result: pass

### 3. Admin User Table
expected: The /admin/users page shows a table with columns: Name, Email, Role, Created, Depots, Last Active. Your own row shows a "You" badge. Role column shows "admin" or "user" badges. Each row has a three-dot menu.
result: pass

### 4. Create User Dialog
expected: A "Create User" button (with Plus icon) appears in the admin users header area. Clicking it opens a dialog with Name and Email fields. After submitting, the dialog switches to show a monospace temporary password with a copy-to-clipboard button. Closing and reopening the dialog resets it to the form state.
result: pass

### 5. Delete User Dialog
expected: From the three-dot menu on another user's row, clicking "Delete user" opens an AlertDialog showing the user's data counts (depots, transactions, watchlist entries). You must type the user's exact name to enable the red Delete button. Your own row's delete option should be disabled.
result: pass

### 6. Admin Reset Password (retest)
expected: From the three-dot menu, clicking "Reset password" opens an AlertDialog confirmation. After confirming, it shows a one-time temporary password with a copy button. The target user's sessions are revoked and they'll be forced to change password on next login.
result: issue
reported: "password reset works but new password is not shown immediately. when clicking reset again next time, then it shows the password with Done button from the previous reset."
severity: major

### 7. Self-Service Change Password
expected: In the main app sidebar (desktop and mobile), a "Change Password" button is visible. Clicking it opens a dialog with Current Password, New Password, and Confirm Password fields. A 3-segment password strength bar (weak/medium/strong) shows real-time feedback as you type the new password.
result: pass

### 8. Forced Password Change Modal (retest)
expected: When a user is flagged with mustChangePassword (e.g., after admin reset), they see a blocking, undismissable modal on every page. The modal has no close button and requires setting a new password with strength feedback. After successfully changing, the modal disappears and the app becomes usable.
result: issue
reported: "can change password, but when i log in, i am not redirected to change password"
severity: major

## Summary

total: 8
passed: 6
issues: 2
pending: 0
skipped: 0

## Gaps

- truth: "After admin reset password confirmation, dialog switches to show the one-time temporary password with a copy button"
  status: failed
  reason: "User reported: password reset works but new password is not shown immediately. when clicking reset again next time, then it shows the password with Done button from the previous reset."
  severity: major
  test: 6
  root_cause: "Plan 19-04 fix was never applied. AlertDialogAction on line 89 of admin-reset-password-dialog.tsx still auto-closes the dialog via Radix UI default behavior before the async handleReset completes. Stale result shown on next open because async setState races against the close reset."
  artifacts:
    - path: "src/components/admin-reset-password-dialog.tsx"
      issue: "AlertDialogAction auto-closes dialog before async server action completes — fix never applied"
  missing:
    - "Replace AlertDialogAction with a regular Button so the dialog stays open during the async reset"
    - "Remove unused AlertDialogAction import"
  debug_session: ".planning/debug/reset-dialog-still-closes.md"

- truth: "Users flagged with mustChangePassword see a blocking, undismissable modal that requires setting a new password before using the app"
  status: failed
  reason: "User reported: can change password, but when i log in, i am not redirected to change password"
  severity: major
  test: 8
  root_cause: "Plan 19-04 fix was never applied. betterAuth() config in src/lib/auth.ts still has no user.additionalFields for mustChangePassword. The field exists in Prisma/DB but Better Auth does not expose it in session.user. The as any cast in layout.tsx masks the undefined value."
  artifacts:
    - path: "src/lib/auth.ts"
      issue: "Missing user.additionalFields config for mustChangePassword — fix never applied"
    - path: "src/app/(app)/layout.tsx"
      issue: "as any cast masks the missing field — always evaluates to false"
  missing:
    - "Add mustChangePassword to user.additionalFields in betterAuth() config with type boolean, defaultValue false, input false"
    - "Remove the as any cast once the field is properly typed in session"
  debug_session: ".planning/debug/forced-password-modal-missing.md"
