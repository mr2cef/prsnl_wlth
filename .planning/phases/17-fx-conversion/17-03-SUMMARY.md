---
phase: 17-fx-conversion
plan: 03
subsystem: ui, api
tags: [fx, currency, dashboard, portfolio, donut-chart, kpi]

requires:
  - phase: 17-fx-conversion
    provides: FX cache service (getCachedFxRate) and convertAmount utility from plan 01
provides:
  - FX-converted depot totals in dashboard
  - Unified currency group summaries with FX conversion
  - FX-weighted donut chart allocation
affects: []

tech-stack:
  added: []
  patterns: [FX-converted aggregation at RSC level, data-driven components unchanged]

key-files:
  created: []
  modified:
    - src/app/(app)/dashboard/page.tsx

key-decisions:
  - "PortfolioKpiCards and AllocationChart need no changes — they are data-driven"
  - "Performance sparklines stay in native currencies (no historical FX conversion)"
  - "Cash balance already in depot currency, no conversion needed"

patterns-established:
  - "FX-converted totals computed at RSC level, components receive pre-converted data"

requirements-completed: [FX-02]

duration: 3min
completed: 2026-03-01
---

# Phase 17 Plan 03: Dashboard FX-Converted Totals Summary

**FX-converted depot totals with unified currency group summaries and FX-weighted donut chart allocation**

## Performance

- **Duration:** 3 min
- **Tasks:** 2
- **Files modified:** 1

## Accomplishments
- Dashboard RSC computes FX-converted totals per depot (market value + invested capital)
- Currency groups use unified FX-converted totals instead of fragmented native values
- Donut chart reflects true FX-weighted allocation
- DepotCard shows FX-converted market value and P&L%
- PortfolioKpiCards and AllocationChart confirmed to work without modification

## Task Commits

1. **Task 1: Compute FX-converted depot totals in dashboard RSC** - `f18b326` (feat)
2. **Task 2: Verify KPI and allocation components** - No commit needed (verification pass, no changes required)

## Files Created/Modified
- `src/app/(app)/dashboard/page.tsx` - FX-converted depot totals, updated currency groups and allocations

## Decisions Made
- PortfolioKpiCards and AllocationChart are data-driven and required no modification
- Performance sparklines remain in native currencies (no historical FX conversion applied)

## Deviations from Plan
None - plan executed exactly as written.

## Issues Encountered
None

## Next Phase Readiness
- Phase 17 complete: FX cache, holdings dual-currency, dashboard FX totals all implemented
- All 113 tests pass

---
*Phase: 17-fx-conversion*
*Completed: 2026-03-01*
