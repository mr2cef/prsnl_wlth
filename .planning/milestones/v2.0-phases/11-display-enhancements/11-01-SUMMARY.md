---
phase: 11-display-enhancements
plan: 01
subsystem: ui
tags: [recharts, sparkline, price-trend, holdings-table, prisma, rsc]

requires:
  - phase: 10-foundation-fixes
    provides: Holdings table and depot RSC page patterns
  - phase: 03-holdings-kpi
    provides: HoldingRow interface and HoldingsTable component

provides:
  - PriceSparkline component (src/components/price-sparkline.tsx) — reusable Recharts trend line
  - HoldingRow.sparklineData field (Array<{close: number}>)
  - Holdings table Trend column with 30-day price sparklines
  - Depot RSC page batches PriceCache 30-day history for all held tickers

affects: [watchlist-table, 11-02, 11-display-enhancements-verify]

tech-stack:
  added: []
  patterns:
    - "PriceSparkline: height={32} explicit px on ResponsiveContainer, isAnimationActive={false} to prevent flash"
    - "RSC boundary: Decimal.toNumber() before passing sparklineData to client"
    - "Sparkline column: hidden sm:table-cell — visible only on sm and above breakpoints"

key-files:
  created:
    - src/components/price-sparkline.tsx
  modified:
    - src/components/holdings-table.tsx
    - src/app/(app)/depots/[id]/page.tsx

key-decisions:
  - "height={32} explicit pixels on ResponsiveContainer — table cells have no implicit height; height='100%' resolves to 0"
  - "isAnimationActive={false} — prevents animation flash on table re-renders (Recharts default is true)"
  - "sparklineData: empty array = no history — PriceSparkline renders — dash, consistent with CASH row"
  - "Only select ticker+close from PriceCache (omit date) — date not needed client-side, smaller payload"
  - "CASH row dash uses hidden sm:table-cell to match Trend column visibility — no column count mismatch"

patterns-established:
  - "PriceSparkline pattern: shared component, empty array = dash, green/red based on first vs last close"
  - "Sparkline batch fetch: findMany with date gte thirtyDaysAgo, orderBy date asc, .toNumber() serialization"

requirements-completed:
  - DISP-01

duration: 3min
completed: 2026-02-28
---

# Phase 11 Plan 01: PriceSparkline + Holdings Table Sparklines Summary

**Shared PriceSparkline Recharts component wired into holdings table as a Trend column with 30-day PriceCache batch query in the depot RSC page**

## Performance

- **Duration:** 3 min
- **Started:** 2026-02-28T21:07:34Z
- **Completed:** 2026-02-28T21:10:10Z
- **Tasks:** 3
- **Files modified:** 3 (1 created, 2 modified)

## Accomplishments
- Created reusable PriceSparkline component (Recharts LineChart, no axes, 32px, green/red trend)
- Extended HoldingRow with sparklineData field; HoldingsTable renders Trend column
- Depot RSC page batch-fetches 30-day PriceCache history with Decimal serialization
- CASH row has matching hidden dash cell — no column count mismatch on any viewport
- Trend column hidden below sm breakpoint (mobile-safe)

## Task Commits

1. **Task 1: Create PriceSparkline component** - `131257b` (feat)
2. **Tasks 2+3: Wire sparklines into holdings table and depot RSC** - `6e689ee` (feat)

## Files Created/Modified
- `src/components/price-sparkline.tsx` - Reusable Recharts sparkline; exports PriceSparkline + SparklinePoint
- `src/components/holdings-table.tsx` - Added sparklineData to HoldingRow; Trend column header + cells; CASH row dash
- `src/app/(app)/depots/[id]/page.tsx` - 30-day PriceCache batch query; sparklineMap grouping; sparklineData in holdingsDisplay

## Decisions Made
- Tasks 2 and 3 committed atomically — they're a single unit (type change requires both files to compile)
- Only select ticker+close from PriceCache (omit date — not needed client-side)
- Decimal.toNumber() in sparklineMap loop — required for RSC boundary (Prisma Decimal cannot cross)

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness
- DISP-01 complete — holdings table now shows Trend sparklines
- PriceSparkline component available for Plan 11-02 (watchlist table)
- Plan 11-02 can now safely depend on src/components/price-sparkline.tsx

---
*Phase: 11-display-enhancements*
*Completed: 2026-02-28*
