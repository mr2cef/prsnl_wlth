---
phase: 17-fx-conversion
plan: 02
subsystem: ui, api
tags: [fx, currency, holdings, dual-currency, tooltip]

requires:
  - phase: 17-fx-conversion
    provides: FX cache service (getCachedFxRate) and convertAmount utility from plan 01
provides:
  - Dual-currency holdings display with FX tooltips
  - FX-converted market value and P&L in depot base currency
  - FX unavailable banner and timestamp display
affects: []

tech-stack:
  added: []
  patterns: [dual-currency cell pattern with primary converted + secondary native]

key-files:
  created: []
  modified:
    - src/app/(app)/depots/[id]/page.tsx
    - src/components/holdings-table.tsx
    - src/components/depot-holdings-section.tsx
    - src/components/depot-page-client.tsx

key-decisions:
  - "Market Value column added between Trend and Total P&L"
  - "Avg cost and per-share price stay in native currency (locked decision)"
  - "P&L percentage stays in native currency (pure stock performance)"
  - "Same-currency holdings show single value line, no redundant secondary"

patterns-established:
  - "Dual-currency cell: converted primary with tooltip, native secondary in muted text"

requirements-completed: [FX-01]

duration: 4min
completed: 2026-03-01
---

# Phase 17 Plan 02: Depot Holdings Dual-Currency Display Summary

**Dual-currency Market Value and P&L cells in HoldingsTable with FX rate tooltips, banner fallback, and timestamp display**

## Performance

- **Duration:** 4 min
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Depot page RSC batch-fetches FX rates for all unique stock currencies
- Market Value column shows converted value in depot base currency with native value below
- Total P&L column shows converted P&L with native value below
- FX rate tooltip on hover (e.g. "1 USD = 0.9200 EUR")
- FX unavailable banner shows when rates cannot be fetched
- FX timestamp displays when foreign currencies are present

## Task Commits

1. **Task 1: Extend depot page RSC with FX rate fetching** - `3a9576c` (feat)
2. **Task 2: Add dual-currency display to HoldingsTable** - `36547db` (feat)

## Files Created/Modified
- `src/app/(app)/depots/[id]/page.tsx` - FX rate batch-fetching, converted values computation
- `src/components/holdings-table.tsx` - Dual-currency cells, Market Value column, FX banner/timestamp
- `src/components/depot-holdings-section.tsx` - FX props threading
- `src/components/depot-page-client.tsx` - FX props threading

## Decisions Made
None - followed plan as specified

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None

## Next Phase Readiness
- Holdings dual-currency display complete, ready for plan 17-03 (dashboard FX-converted totals)

---
*Phase: 17-fx-conversion*
*Completed: 2026-03-01*
