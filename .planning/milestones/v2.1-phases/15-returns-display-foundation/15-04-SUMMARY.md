---
phase: 15-returns-display-foundation
plan: "04"
subsystem: ui
tags: [tailwind, dialog, holdings-table, depot-page, layout, formatting]

# Dependency graph
requires:
  - phase: 15-returns-display-foundation
    provides: holdings table with price columns, bulk transaction dialog, depot page layout
provides:
  - Holdings table avg cost and current price with 2 decimal places
  - Bulk transaction dialog at sm:max-w-5xl on desktop (9-column grid usable)
  - Depot page constrained to max-w-7xl with mx-auto centering
affects: []

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Dialog width override: use sm: prefix on consumer className to match dialog default breakpoint for tailwind-merge to resolve correctly"
    - "formatCurrency without explicit decimals param defaults to 2 decimal places"

key-files:
  created: []
  modified:
    - src/components/holdings-table.tsx
    - src/app/(app)/depots/[id]/page.tsx
    - src/components/depot-page-client.tsx
    - src/components/bulk-transaction-form.tsx

key-decisions:
  - "Dialog width override requires matching breakpoint prefix (sm:max-w-5xl not max-w-5xl) because tailwind-merge resolves by breakpoint bucket"
  - "formatCurrency 4-decimal param removed — default 2 decimal places is correct for UI display of prices"
  - "Depot page uses max-w-7xl (1280px) for content constraint on ultra-wide screens"

patterns-established:
  - "Consumer className for DialogContent must use sm: prefix to override sm:max-w-lg default"

requirements-completed: [PLSH-01, PLSH-03]

# Metrics
duration: 7min
completed: 2026-03-01
---

# Phase 15 Plan 04: UAT UI Fixes Summary

**Three CSS/layout UAT gaps closed: 2-decimal price formatting, readable depot page width constraint, and bulk dialog wide enough for its 9-column grid.**

## Performance

- **Duration:** 7 min
- **Started:** 2026-03-01T16:32:08Z
- **Completed:** 2026-03-01T16:39:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Holdings table avg cost and current price now display 2 decimal places (was 4) — matches expected financial display convention
- Bulk transaction dialog now renders at up to 1024px on desktop via `sm:max-w-5xl` override — 9-column grid is fully legible
- Depot page content constrained to max-w-7xl (1280px) with mx-auto centering — readable on ultra-wide monitors
- Button group gap increased from gap-2 to gap-3 for breathing room

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix decimal places and depot page layout** - `785a597` (fix)
2. **Task 2: Fix bulk transaction dialog width** - `4e6354b` (fix)

## Files Created/Modified
- `src/components/holdings-table.tsx` - Removed explicit `, 4` decimal arg from avgCost and currentPrice formatCurrency calls
- `src/app/(app)/depots/[id]/page.tsx` - Added `max-w-7xl mx-auto` to root content div
- `src/components/depot-page-client.tsx` - Button group gap-2 changed to gap-3
- `src/components/bulk-transaction-form.tsx` - DialogContent className changed from `max-w-5xl` to `sm:max-w-5xl`

## Decisions Made
- Dialog width override: the consumer must use `sm:max-w-5xl` (with `sm:` prefix) to match the dialog primitive's `sm:max-w-lg` default at the same breakpoint. Plain `max-w-5xl` lands in a different tailwind-merge bucket and does not override the `sm:` prefixed default.
- Chose not to modify `dialog.tsx` (shared UI primitive) — the fix belongs at the consumer call site in `bulk-transaction-form.tsx`.

## Deviations from Plan

None — plan executed exactly as written. The plan itself contained detailed analysis of the tailwind-merge breakpoint issue and prescribed the correct fix.

## Issues Encountered
- Intermittent Next.js Turbopack build race condition (`ENOENT: _buildManifest.js.tmp.*`) — pre-existing flaky CI environment issue, not related to our changes. Build passes on retry. TypeScript type-check (`npx tsc --noEmit`) passes cleanly.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All 3 UAT-reported layout/formatting issues closed
- Holdings table, bulk dialog, and depot page are production-ready for wide-screen use
- Phase 15 UAT gaps resolved — ready for next phase planning

---
*Phase: 15-returns-display-foundation*
*Completed: 2026-03-01*
