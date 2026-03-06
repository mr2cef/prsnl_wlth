---
phase: 16-performance-graph
plan: 01
subsystem: api
tags: [prisma, decimal, performance, chart, cash-tracking]

requires:
  - phase: 15-returns-display-foundation
    provides: "ChartPoint type, computePerformanceTimeline, KPI cards, sparkline"
provides:
  - "Extended ChartPoint with stockHoldings, cashBalance, totalDepotValue fields"
  - "Cash-tracking replay loop across all 5 transaction types"
  - "Legacy depot backward compatibility via hasCashInTxns flag"
affects: [16-performance-graph, dashboard, depot-kpi-cards, market-value-sparkline]

tech-stack:
  added: []
  patterns: ["Cash balance clamping for chart rendering", "hasCashInTxns legacy compat flag"]

key-files:
  created: []
  modified:
    - "src/lib/performance.ts"
    - "src/components/depot-kpi-cards.tsx"
    - "src/components/market-value-sparkline.tsx"
    - "src/app/(app)/dashboard/page.tsx"

key-decisions:
  - "totalDepotValue includes dividends via cashBalance — no separate totalDividends addition needed in KPI calculations"
  - "Legacy depots without CASH_IN keep BUY-based investedCapital tracking to avoid breaking existing data"
  - "cashBalance clamped >= 0 for chart rendering (negative cash from buys without CASH_IN is hidden)"

patterns-established:
  - "hasCashInTxns flag: check for CASH_IN transactions to determine investedCapital tracking mode"
  - "Cash-only depot support: allTickers.length === 0 no longer returns early"

requirements-completed: [PERF-02, PERF-03]

duration: 8min
completed: 2026-03-01
---

# Plan 16-01: Data Model & Cash Tracking Summary

**Extended ChartPoint with cashBalance/totalDepotValue and migrated all consumers from marketValue/totalReturn to new field names**

## Performance

- **Duration:** 8 min
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- ChartPoint interface extended with stockHoldings, cashBalance, totalDepotValue (removed marketValue, totalReturn)
- Replay loop tracks cash across CASH_IN, CASH_OUT, BUY, SELL, DIVIDEND transactions
- All consumers (KPI cards, sparkline, dashboard) migrated to totalDepotValue
- Legacy depot backward compatibility preserved via hasCashInTxns flag

## Task Commits

1. **Task 1: Extend ChartPoint and update computePerformanceTimeline** - `52dcd4d` (feat)
2. **Task 2: Migrate all ChartPoint consumers to new field names** - `62dc799` (feat)

## Files Created/Modified
- `src/lib/performance.ts` - Extended ChartPoint type, cash-tracking replay loop
- `src/components/depot-kpi-cards.tsx` - Use totalDepotValue for KPI calculations
- `src/components/market-value-sparkline.tsx` - Use totalDepotValue for trend comparison
- `src/app/(app)/dashboard/page.tsx` - Use totalDepotValue for portfolio aggregation

## Decisions Made
- totalDepotValue already includes dividends (they add to cashBalance), so KPI cards no longer need separate totalDividends addition
- Legacy depots without CASH_IN transactions keep BUY-based investedCapital logic to avoid double-counting

## Deviations from Plan
None - plan executed as specified.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- depot-performance-chart.tsx has expected TypeScript errors (references old marketValue/totalReturn) — these are resolved in Plan 16-02
- All data fields ready for the stacked area chart visualization

---
*Phase: 16-performance-graph*
*Completed: 2026-03-01*
