---
created: 2026-03-12T22:13:11.302Z
title: Fix password reset dialog not closing after first change
area: auth
files:
  - src/components/forced-password-change-modal.tsx
  - src/lib/actions/auth.ts
  - src/components/admin-reset-password-dialog.tsx
  - src/app/(app)/layout.tsx
---

## Problem

When an admin resets a user's password and the user logs in, the forced password change dialog opens correctly. However, after the user successfully changes their password, the dialog does not close. The user must change the password a second time before the dialog finally closes. The password is actually changed on the first attempt — only the dialog dismissal is broken.

Likely cause: the `mustChangePassword` flag or session state is not being updated/re-checked after the first successful password change, so the dialog re-renders as if the password still needs changing.

## Solution

Investigate `forced-password-change-modal.tsx` and the auth action that handles the password change. Ensure:
1. The `mustChangePassword` flag is cleared in the database after successful change
2. The session/auth state is refreshed so the UI detects the flag change
3. The modal closes immediately after the first successful password change
