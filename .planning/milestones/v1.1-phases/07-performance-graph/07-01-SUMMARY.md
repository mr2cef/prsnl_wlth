---
phase: 07-performance-graph
plan: 01
subsystem: api
tags: [recharts, yahoo-finance2, performance, chart, prisma, decimal]

requires:
  - phase: 03-transactions-p-l
    provides: Transaction model with date, ticker, quantity, price, fees, fxRate
  - phase: 02-stock-data-cache
    provides: PriceCache model and Yahoo Finance provider
provides:
  - computePerformanceTimeline() async function for daily chart data
  - ChartPoint interface (date, investedCapital, marketValue)
  - GET /api/depots/[id]/performance API route with auth
  - shadcn chart component (recharts 2.15.4 wrapper)
affects: [07-02-performance-chart-ui]

tech-stack:
  added: [recharts 2.15.4, shadcn chart component]
  patterns: [incremental transaction replay, PriceCache backfill from Yahoo]

key-files:
  created:
    - src/lib/performance.ts
    - src/app/api/depots/[id]/performance/route.ts
    - src/components/ui/chart.tsx
  modified:
    - package.json

key-decisions:
  - "Used upsert loop instead of createMany with skipDuplicates — SQLite adapter doesn't support skipDuplicates"
  - "FX handling v1: use Transaction.fxRate for invested capital; assume fxRate=1 for market value (avoid unverified EURUSD=X calls)"
  - "Incremental replay O(days+txns) with running holdings map — not naive per-day computeHoldings recomputation"

patterns-established:
  - "Performance timeline: pure async computation function in lib/, API route as thin auth+fetch wrapper"
  - "PriceCache backfill: check in-memory map first, fetch from Yahoo only for tickers with no cached data"

requirements-completed: [PERF-01, PERF-02]

duration: 5min
completed: 2026-02-27
---

# Phase 07 Plan 01: Performance Timeline Engine Summary

**On-demand performance timeline computation with incremental transaction replay, Yahoo Finance backfill, and authenticated API route**

## Performance

- **Duration:** ~5 min
- **Started:** 2026-02-27
- **Completed:** 2026-02-27
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Created computePerformanceTimeline() with O(days+txns) incremental replay algorithm
- Batch PriceCache fetch with automatic Yahoo Finance historical backfill and upsert caching
- GET /api/depots/[id]/performance route with auth, access control, and from/to query params
- Installed shadcn chart component (recharts 2.15.4) ready for UI consumption

## Task Commits

Each task was committed atomically:

1. **Task 1: Install shadcn chart + create performance engine** - `82a5565` (feat)
2. **Task 2: Create GET /api/depots/[id]/performance route** - `a8d1a73` (feat)

## Files Created/Modified
- `src/lib/performance.ts` - computePerformanceTimeline() and ChartPoint interface
- `src/app/api/depots/[id]/performance/route.ts` - Authenticated GET endpoint
- `src/components/ui/chart.tsx` - shadcn chart wrapper for recharts
- `package.json` - Added recharts dependency

## Decisions Made
- Used upsert loop instead of createMany with skipDuplicates — SQLite adapter doesn't support skipDuplicates
- FX handling v1: Transaction.fxRate for invested capital; fxRate=1 assumption for market value prices
- Incremental replay with running holdings map for O(days+txns) efficiency

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] SQLite adapter doesn't support skipDuplicates in createMany**
- **Found during:** Task 1 (performance engine implementation)
- **Issue:** `prisma.priceCache.createMany({ skipDuplicates: true })` produces TS error — SQLite adapter types don't include skipDuplicates
- **Fix:** Replaced with upsert loop for each price row
- **Files modified:** src/lib/performance.ts
- **Verification:** npx tsc --noEmit passes
- **Committed in:** 82a5565

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Necessary for SQLite compatibility. No scope creep.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Performance engine and API route ready for Plan 02 UI consumption
- ChartPoint interface exported for component props
- shadcn chart component installed

---
*Phase: 07-performance-graph*
*Completed: 2026-02-27*
