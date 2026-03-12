---
status: diagnosed
trigger: "admin reset password dialog STILL closes before showing temp password"
created: 2026-03-11T00:00:00Z
updated: 2026-03-11T00:00:00Z
---

## Current Focus

hypothesis: AlertDialogAction was NOT replaced with Button - the prior fix was never applied
test: Read the source file and check line 89
expecting: Should see Button, actually see AlertDialogAction
next_action: Report root cause

## Symptoms

expected: Dialog stays open after clicking Reset Password, transitions to result state showing temp password
actual: Dialog closes immediately on confirm click. Next open shows stale result from prior reset.
errors: none
reproduction: Open admin table > click reset password for any user > click Reset Password in confirm dialog
started: Since dialog was created; prior fix attempt did not resolve it

## Eliminated

(none needed - root cause is clear)

## Evidence

- timestamp: 2026-03-11
  checked: admin-reset-password-dialog.tsx line 89
  found: Still uses `<AlertDialogAction onClick={handleReset} disabled={isLoading}>` - the fix was NOT applied
  implication: AlertDialogPrimitive.Action auto-closes the dialog on click (Radix built-in behavior), so handleReset fires but the dialog closes before the async result returns

- timestamp: 2026-03-11
  checked: admin-reset-password-dialog.tsx line 12
  found: AlertDialogAction is still imported from ui/alert-dialog
  implication: Confirms the prior fix plan (replace AlertDialogAction with Button) was never executed in this file

- timestamp: 2026-03-11
  checked: ui/alert-dialog.tsx lines 147-162
  found: AlertDialogAction wraps AlertDialogPrimitive.Action which is Radix's Action primitive - this primitive auto-closes the dialog when clicked
  implication: This is the definitive auto-close mechanism

- timestamp: 2026-03-11
  checked: admin-reset-password-dialog.tsx line 68
  found: onOpenChange fires handleClose() when open becomes false, which resets ALL state (setState("confirm"), setTempPassword(""), etc.)
  implication: When AlertDialogAction auto-closes -> onOpenChange(false) fires -> all state resets. BUT the async handleReset is still running, so setTempPassword and setState("result") fire AFTER the reset, leaving stale state for next open.

- timestamp: 2026-03-11
  checked: admin-reset-password-dialog.tsx line 86
  found: AlertDialogCancel also has onClick={handleClose} - this is fine for Cancel but confirms handleClose resets state
  implication: The Cancel button is correct behavior, but it also auto-closes via Radix

## Resolution

root_cause: |
  TWO co-occurring bugs:

  **Bug 1 (PRIMARY): AlertDialogAction was never replaced with Button.**
  Line 89 still uses `<AlertDialogAction>` which renders Radix's `AlertDialogPrimitive.Action`.
  This primitive has built-in behavior to close the dialog on click. So clicking "Reset Password"
  immediately closes the dialog before the async server action can complete and transition to
  the "result" state.

  **Bug 2 (SECONDARY): Race condition causes stale state on next open.**
  The close sequence is:
  1. User clicks AlertDialogAction (line 89)
  2. Radix auto-closes the dialog -> onOpenChange(false) fires (line 68)
  3. handleClose() resets all state: setState("confirm"), setTempPassword(""), etc.
  4. Parent sets resetTarget to null (onClose callback)
  5. BUT handleReset() is still running asynchronously
  6. When the server action resolves, setTempPassword(result) and setState("result") execute
  7. These state updates land on an unmounted/closed dialog
  8. Next time dialog opens, React may still hold the stale state from step 6

  The fix is straightforward:
  - Replace `<AlertDialogAction>` on line 89 with `<Button>` to prevent auto-close
  - Remove the AlertDialogAction import (line 12) if no longer needed
  - The Cancel button using AlertDialogCancel is fine (auto-close on cancel is desired)
  - Consider also removing AlertDialogCancel and using Button + handleClose for consistency

fix: NOT APPLIED (diagnosis only)
verification: NOT YET
files_changed: []
