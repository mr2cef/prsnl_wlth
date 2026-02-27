---
phase: 09-ux-polish-nav-gaps
plan: 01
subsystem: ui
tags: [lucide-react, navigation, watchlist, next.js]

# Dependency graph
requires:
  - phase: 06-dcf-calculator
    provides: /dcf route that nav links point to
  - phase: 05-watchlist
    provides: WatchlistClient and AddToWatchlistDialog components
provides:
  - DCF nav entry in sidebar, Sheet menu, and mobile bottom nav with Calculator icon
  - Watchlist empty state with centered Add Stock CTA button
affects: [mobile-nav, app-shell, watchlist-client]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Nav items added by extending navItems array in app-shell.tsx and mobile-nav.tsx"
    - "Empty state CTAs placed in parent client component (not table) to avoid circular imports"

key-files:
  created: []
  modified:
    - src/components/app-shell.tsx
    - src/components/mobile-nav.tsx
    - src/components/watchlist-client.tsx

key-decisions:
  - "DCF empty state CTA placed in watchlist-client.tsx not watchlist-table.tsx — add-to-watchlist-dialog.tsx imports WatchlistRow from watchlist-table.tsx; reverse import would be circular"
  - "DCF nav label is 'DCF' (not 'DCF Calculator') — mobile bottom bar requires short labels"

patterns-established:
  - "Empty state CTA pattern: conditional render in parent client component, not in table component, to avoid circular import chains"

requirements-completed: [DCF-01, WTCH-01]

# Metrics
duration: 5min
completed: 2026-02-27
---

# Phase 09 Plan 01: UX Polish Nav Gaps Summary

**DCF Calculator added to sidebar, Sheet menu, and mobile bottom nav; watchlist empty state now shows a centered Add Stock CTA instead of plain text**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-02-27T20:10:00Z
- **Completed:** 2026-02-27T20:15:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Desktop sidebar and Sheet mobile menu now show DCF entry with Calculator icon linking to /dcf
- Mobile bottom nav shows DCF icon+label as 5th entry; active highlighting works via existing pathname.startsWith logic
- Watchlist empty state shows "Your watchlist is empty." with a centered AddToWatchlistDialog button; WatchlistTable only renders when rows exist

## Task Commits

Each task was committed atomically:

1. **Task 1: Add DCF nav entry to sidebar and mobile nav** - `0063197` (feat)
2. **Task 2: Fix watchlist empty state to show Add Stock CTA** - `7c57b28` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified

- `src/components/app-shell.tsx` - Added Calculator import and DCF navItems entry
- `src/components/mobile-nav.tsx` - Added Calculator import and DCF navItems entry
- `src/components/watchlist-client.tsx` - Added rows.length === 0 guard with centered AddToWatchlistDialog empty state

## Decisions Made

- DCF nav label is "DCF" (not "DCF Calculator") — mobile bottom bar requires short labels to fit within the flex items
- Empty state CTA placed in watchlist-client.tsx (parent), not watchlist-table.tsx, to avoid circular module dependency (add-to-watchlist-dialog.tsx imports WatchlistRow from watchlist-table.tsx)

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All 3 UX gaps from v1.1 audit closed: DCF-NAV, DCF-DIRECT-NAV, WTCH-01
- Ready for next phase

---
*Phase: 09-ux-polish-nav-gaps*
*Completed: 2026-02-27*
