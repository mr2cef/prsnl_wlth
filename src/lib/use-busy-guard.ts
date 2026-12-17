import { useState } from "react";

/**
 * Keeps a dialog open while its content is busy: closing would lose the outcome (a failure,
 * a temporary password) and let a fresh form submit the same thing again. Set busy outside
 * an async action, since updates inside one only show once it has finished.
 */
export function useBusyGuard(onOpenChange: (open: boolean) => void) {
  const [busy, setBusy] = useState(false);
  return {
    busy,
    setBusy,
    onOpenChange: (open: boolean) => {
      if (open || !busy) onOpenChange(open);
    },
  };
}
