---
phase: 11-display-enhancements
plan: 02
subsystem: ui
tags: [recharts, sparkline, price-trend, watchlist-table, prisma, rsc]

requires:
  - phase: 11-display-enhancements
    plan: 01
    provides: PriceSparkline component, sparklineData batch-fetch pattern

provides:
  - WatchlistRow.sparklineData field (Array<{close: number}>)
  - Watchlist table Trend column with 30-day price sparklines
  - Watchlist RSC page batches PriceCache 30-day history for all watched tickers

affects: [11-display-enhancements-verify]

tech-stack:
  added: []
  patterns:
    - "Promise.all extended pattern: add priceCache.findMany to existing parallel fetch"
    - "sparklineData: [] default for client-side row construction (add-to-watchlist-dialog)"

key-files:
  created: []
  modified:
    - src/components/watchlist-table.tsx
    - src/app/(app)/watchlist/page.tsx
    - src/components/watchlist-client.tsx
    - src/components/add-to-watchlist-dialog.tsx

key-decisions:
  - "add-to-watchlist-dialog.tsx required sparklineData: [] fix — WatchlistRow type now requires the field"
  - "Trend column placed after Price column (not end of table) — consistent with holdings table pattern"
  - "colSpan updated 7 → 8 — critical for correct empty-state rendering"

patterns-established:
  - "WatchlistRow type changes require checking all sites that construct WatchlistRow objects"

requirements-completed:
  - DISP-02

duration: 3min
completed: 2026-02-28
---

# Phase 11 Plan 02: Watchlist Sparklines Summary

**30-day price sparklines wired into watchlist table by reusing PriceSparkline component, with Promise.all extended to include PriceCache batch query**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-28T21:10:10Z
- **Completed:** 2026-02-28T21:13:19Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- WatchlistRow extended with sparklineData; WatchlistTable renders Trend column (hidden on mobile)
- Watchlist RSC page batches PriceCache 30-day history within existing Promise.all
- Empty-state colSpan corrected from 7 to 8
- sparklineData: [] default added in watchlist-client and add-to-watchlist-dialog for newly-added tickers

## Task Commits

1. **Tasks 1+2: Wire sparklines into watchlist table and RSC page** - `37f37c7` (feat)

## Files Created/Modified
- `src/components/watchlist-table.tsx` - WatchlistRow.sparklineData; Trend column header + cells; colSpan 7→8
- `src/app/(app)/watchlist/page.tsx` - Extended Promise.all with priceCache.findMany; sparklineMap building
- `src/components/watchlist-client.tsx` - sparklineData: [] default in handleAdded
- `src/components/add-to-watchlist-dialog.tsx` - sparklineData: [] in onAdded() call

## Decisions Made
- Trend column placed after Price (not at end) — consistent with holdings table layout

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] add-to-watchlist-dialog.tsx missing sparklineData field**
- **Found during:** Task 2 (type check after WatchlistRow extension)
- **Issue:** add-to-watchlist-dialog.tsx constructs a WatchlistRow object from API response and passes it to onAdded(); sparklineData field missing caused TypeScript error
- **Fix:** Added `sparklineData: []` to the onAdded() call — newly-added ticker has no price history yet
- **Files modified:** src/components/add-to-watchlist-dialog.tsx
- **Verification:** npm run build passes without TypeScript errors
- **Committed in:** 37f37c7 (combined with task commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Required fix for type safety. No scope creep — sparklineData: [] is correct for newly-added tickers with no cached history.

## Issues Encountered

None

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness
- DISP-02 complete — watchlist table now shows Trend sparklines
- All 3 plans of Phase 11 complete
- Ready for Phase 11 verification

---
*Phase: 11-display-enhancements*
*Completed: 2026-02-28*
