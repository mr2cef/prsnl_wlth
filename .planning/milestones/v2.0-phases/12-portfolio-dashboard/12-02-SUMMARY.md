---
phase: 12-portfolio-dashboard
plan: 02
subsystem: ui
tags: [recharts, sparkline, depot-card, portfolio]

requires:
  - phase: 11-display-enhancements
    provides: PriceSparkline pattern (LineChart + ResponsiveContainer)
provides:
  - MarketValueSparkline component accepting ChartPoint[] with dataKey="marketValue"
  - DepotCard extended with marketValue, pnlPct, sparklineData optional props
  - Backward-compatible DepotCard (existing callers unaffected)
affects: 12-portfolio-dashboard (plan 12-03)

tech-stack:
  added: []
  patterns:
    - "MarketValueSparkline: sibling to PriceSparkline, uses dataKey=marketValue on ChartPoint[]"
    - "DepotCard optional props pattern: marketValue/pnlPct/sparklineData rendered only when provided"

key-files:
  created:
    - src/components/market-value-sparkline.tsx
  modified:
    - src/components/depot-card.tsx

key-decisions:
  - "MarketValueSparkline returns null (not dash) for empty data — card handles empty state display"
  - "DepotCard conditional rendering: (marketValue !== undefined || pnlPct !== undefined) guard"
  - "height={40} for market value sparkline (vs 32 for price sparkline — card has more vertical room)"
  - "-mx-1 on sparkline container extends to card edge for full-width appearance"

patterns-established:
  - "ChartPoint[] reused from performance.ts for market value sparkline data"
  - "Optional props guard pattern for backward-compatible component extension"

requirements-completed:
  - DASH-03

duration: 4min
completed: 2026-02-28
---

# Phase 12 Plan 02: Market Value Sparkline + Depot Card Summary

**MarketValueSparkline component (recharts LineChart, dataKey=marketValue) and backward-compatible DepotCard extension with market value, P&L %, and 30-day sparkline props**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-28T21:38:16Z
- **Completed:** 2026-02-28T21:42:47Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Created `MarketValueSparkline` "use client" component following PriceSparkline pattern
- Uses `dataKey="marketValue"` on `ChartPoint[]` from `computePerformanceTimeline()`
- Green/red color based on first vs last marketValue trend direction
- Extended `DepotCard` with three optional props: `marketValue`, `pnlPct`, `sparklineData`
- Conditional rendering guards ensure existing callers are fully backward-compatible
- Empty depot (null values + empty sparklineData) shows "—" for metrics, hides sparkline

## Task Commits

1. **Task 1: Create MarketValueSparkline component** - `f6626af` (feat)
2. **Task 2: Extend DepotCard with new props** - `449b898` (feat)

## Files Created/Modified
- `src/components/market-value-sparkline.tsx` — MarketValueSparkline component
- `src/components/depot-card.tsx` — Extended with marketValue, pnlPct, sparklineData props

## Decisions Made
- Inline helper functions in DepotCard for formatCurrencyValue/formatPercent (uses closure over `currency` prop)
- MarketValueSparkline returns `null` for empty data rather than "—" dash (card handles the empty display)
- Used `CardDescription` for the description text (was previously `<p className="text-sm text-muted-foreground">`)

## Deviations from Plan

None — plan executed exactly as written (executed inline with 12-01 due to build dependency ordering).

## Issues Encountered
None

## Next Phase Readiness
- MarketValueSparkline ready for use wherever ChartPoint[] data is available
- DepotCard accepts sparklineData and will render sparklines when dashboard passes them
- Plan 12-03 can wire allocationsByCurrency and depotSummaryMap to complete the dashboard

---
*Phase: 12-portfolio-dashboard*
*Completed: 2026-02-28*
