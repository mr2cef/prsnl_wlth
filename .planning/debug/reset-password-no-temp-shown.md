---
status: diagnosed
trigger: "admin reset password dialog does NOT show the newly generated temporary password after confirming"
created: 2026-03-11T00:00:00Z
updated: 2026-03-11T00:00:00Z
---

## Current Focus

hypothesis: AlertDialogAction has default behavior that closes the dialog before handleReset completes
test: Read Radix AlertDialog source behavior for AlertDialogAction
expecting: AlertDialogAction closes dialog on click by default, preventing state transition
next_action: Report root cause

## Symptoms

expected: After confirming reset, dialog transitions to "result" state showing temp password
actual: Temporary password is never shown after confirming
errors: None visible (no error state shown)
reproduction: Click three-dot menu > Reset password > Confirm
started: Since implementation

## Eliminated

(none needed - root cause found on first hypothesis)

## Evidence

- timestamp: 2026-03-11T00:00:00Z
  checked: admin-reset-password-dialog.tsx line 89
  found: AlertDialogAction is used for the "Reset Password" confirm button with onClick={handleReset}
  implication: AlertDialogAction from Radix automatically closes the AlertDialog when clicked (it calls onOpenChange(false)). This triggers handleClose() via the onOpenChange handler on line 68, which resets all state back to "confirm" and calls onClose() (setting resetTarget to null). The dialog closes BEFORE handleReset's async work completes, and even if handleReset does complete, the component is no longer mounted or the dialog is already closed.

- timestamp: 2026-03-11T00:00:00Z
  checked: admin-reset-password-dialog.tsx line 68
  found: onOpenChange={(open) => !open && handleClose()} - when AlertDialogAction auto-closes, this fires handleClose
  implication: handleClose resets state to "confirm", clears tempPassword, and calls onClose() which sets resetTarget=null, unmounting the dialog entirely

## Resolution

root_cause: |
  AlertDialogAction (line 89) is a Radix UI primitive that automatically closes the AlertDialog when clicked.
  The flow is:
  1. User clicks "Reset Password" (AlertDialogAction)
  2. Radix immediately fires onOpenChange(false) on the AlertDialog
  3. onOpenChange handler calls handleClose(), which resets state AND calls onClose()
  4. onClose() sets resetTarget to null in the parent, so user prop becomes null, dialog closes
  5. handleReset() is still running async but the dialog is already closed/unmounted
  6. Even if setTempPassword and setState("result") execute, the component is unmounted

  The fix is to use a regular Button instead of AlertDialogAction for the confirm button,
  so the dialog stays open while the async operation runs and can transition to the "result" state.
  Alternatively, use e.preventDefault() in the onClick handler to prevent AlertDialogAction's
  default close behavior.

fix: (diagnosis only - no fix applied)
verification: (diagnosis only)
files_changed: []
