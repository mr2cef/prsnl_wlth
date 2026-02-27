---
phase: 05-watchlist
plan: 03
subsystem: ui
tags: [react, nextjs, shadcn, watchlist, client-components]

# Dependency graph
requires:
  - phase: 05-01
    provides: "Watchlist API routes (POST entries, DELETE entries, PUT tags, POST tags)"
  - phase: 05-02
    provides: "Watchlist RSC page with batch fundamentals fetch, WatchlistRow interface stub"
  - phase: 04-01
    provides: "formatKpi utility for P/E display"
provides:
  - "Full WatchlistTable client component: tag filter strip (AND semantics), KPI columns, tag editing dropdown, remove"
  - "AddToWatchlistDialog: TickerSearchInput in dialog, POST /api/watchlist/entries, 409 duplicate handling"
  - "WatchlistActions: thin client boundary component for useRouter in RSC page"
affects: [phase-06-dcf, phase-07-snapshot]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Client state mutation pattern: local useState for rows/tags avoids router.refresh() on remove and tag update"
    - "RSC client boundary pattern: WatchlistActions component isolates useRouter from RSC page"
    - "DropdownMenu as Popover substitute: used since Popover not installed; onCloseAutoFocus prevents unwanted close"

key-files:
  created:
    - src/components/add-to-watchlist-dialog.tsx
    - src/components/watchlist-actions.tsx
  modified:
    - src/components/watchlist-table.tsx
    - src/app/(app)/watchlist/page.tsx

key-decisions:
  - "StockSearchResult uses symbol (not ticker) field — adapted AddToWatchlistDialog to use selectedStock.symbol for POST body"
  - "DropdownMenu used instead of Popover for tag editing — Popover not in installed shadcn components; DropdownMenuContent with onCloseAutoFocus provides equivalent UX"
  - "WatchlistTable empty state no longer duplicated in page.tsx — removed redundant empty state from RSC page since WatchlistTable handles it"

patterns-established:
  - "Tag editing via DropdownMenu: reset selection state on open, save on explicit Save button, update local rows state on success"
  - "Dividend yield display: parseFloat(row.dividendYield) * 100).toFixed(2) + '%' — NOT formatKpi — consistent with HoldingsTable"

requirements-completed: [WTCH-01, WTCH-02, WTCH-03, WTCH-04]

# Metrics
duration: 8min
completed: 2026-02-25
---

# Phase 5 Plan 03: Watchlist UI Components Summary

**Interactive WatchlistTable with AND tag filtering, inline tag editing via DropdownMenu, KPI columns, and AddToWatchlistDialog with TickerSearchInput — full WTCH-01 through WTCH-04 delivery**

## Performance

- **Duration:** 8 min
- **Started:** 2026-02-25T20:15:28Z
- **Completed:** 2026-02-25T20:23:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- WatchlistTable: full interactive client component replacing stub — tag filter strip with AND semantics, remove via DELETE API with immediate local state update, tag editing via DropdownMenu (checkbox-style toggles + inline create), P/E via formatKpi, Div Yield as percentage
- AddToWatchlistDialog: Dialog wrapping TickerSearchInput in BUY mode, POST to entries API, 409 duplicate error shown inline, success calls onAdded() for router.refresh()
- WatchlistActions: minimal client boundary enabling useRouter in the RSC watchlist page without converting the whole page to client

## Task Commits

Each task was committed atomically:

1. **Task 1: WatchlistTable — interactive table with filter, KPIs, tag editing, and remove** - `cd6dcd5` (feat)
2. **Task 2: AddToWatchlistDialog — ticker search + add flow + wire into watchlist page** - `873f503` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified
- `src/components/watchlist-table.tsx` - Full WatchlistTable: tag filter strip, table with 7 columns, TagEditor subcomponent via DropdownMenu, remove handler, empty state
- `src/components/add-to-watchlist-dialog.tsx` - Dialog with TickerSearchInput, POST /api/watchlist/entries, inline 409 error
- `src/components/watchlist-actions.tsx` - Client boundary component holding useRouter, renders AddToWatchlistDialog
- `src/app/(app)/watchlist/page.tsx` - Replaced disabled button with WatchlistActions, removed duplicate empty state

## Decisions Made
- **StockSearchResult.symbol vs .ticker:** The actual TickerSearchInput component uses `symbol` (not `ticker` as described in the plan interface). Adapted AddToWatchlistDialog to use `selectedStock.symbol` for both display and POST body — this matches the real component contract.
- **DropdownMenu instead of Popover:** Popover is not in the installed shadcn components. Used DropdownMenu with custom button content (not DropdownMenuItems) plus `onCloseAutoFocus` to prevent auto-dismiss, achieving equivalent UX.
- **Removed duplicate empty state from page.tsx:** Plan 02 had an empty state in the RSC page; now that WatchlistTable handles the empty state itself, the duplicate was removed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Adapted StockSearchResult field name from .ticker to .symbol**
- **Found during:** Task 2 (AddToWatchlistDialog implementation)
- **Issue:** Plan's interface description used `ticker` field, but actual `ticker-search-input.tsx` exports `symbol` field
- **Fix:** Used `selectedStock.symbol` for POST body and display — no API change needed
- **Files modified:** `src/components/add-to-watchlist-dialog.tsx`
- **Verification:** Build passes with no TypeScript errors
- **Committed in:** 873f503 (Task 2 commit)

**2. [Rule 3 - Blocking] Used DropdownMenu instead of unavailable Popover**
- **Found during:** Task 1 (WatchlistTable — tag editing Popover)
- **Issue:** Plan called for Popover/Checkbox components but neither is installed in `/src/components/ui/`
- **Fix:** Used DropdownMenu with custom button content (not DropdownMenuItems) as planned fallback; plan itself noted "use Badge toggles" if Checkbox not installed
- **Files modified:** `src/components/watchlist-table.tsx`
- **Verification:** Build passes, tag editing dropdown renders correctly
- **Committed in:** cd6dcd5 (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 bug/wrong field name, 1 blocking/missing component)
**Impact on plan:** Both fixes necessary for compilation and correct behavior. No scope creep.

## Issues Encountered
- None beyond the deviations documented above.

## User Setup Required
None — no external service configuration required.

## Next Phase Readiness
- All WTCH requirements (WTCH-01 through WTCH-04) satisfied
- Watchlist UI fully functional: add, remove, tag management, tag filtering, KPI display
- Phase 6 (DCF) can proceed — no watchlist dependencies blocking it
- Phase 5 complete after this plan

---
*Phase: 05-watchlist*
*Completed: 2026-02-25*

## Self-Check: PASSED
- src/components/watchlist-table.tsx — FOUND
- src/components/add-to-watchlist-dialog.tsx — FOUND
- src/components/watchlist-actions.tsx — FOUND
- .planning/phases/05-watchlist/05-03-SUMMARY.md — FOUND
- Commit cd6dcd5 — FOUND
- Commit 873f503 — FOUND
