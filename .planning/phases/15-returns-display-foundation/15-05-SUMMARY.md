---
phase: 15-returns-display-foundation
plan: 05
subsystem: ui
tags: [recharts, performance-chart, dividends, total-return, typescript]

# Dependency graph
requires:
  - phase: 15-returns-display-foundation
    provides: computePerformanceTimeline() with ChartPoint interface and DIVIDEND transaction processing
provides:
  - ChartPoint interface with dividendAccumulated and totalReturn fields
  - DIVIDEND transactions processed in timeline replay loop (price * fxRate accumulated)
  - Dashed totalReturn line on performance chart when dividends exist
  - Tooltip showing Dividends row and Total Return gain/loss (not just market value)
affects: [any phase extending performance chart or ChartPoint interface]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Additive dividend accumulation: dividends are income, not invested capital adjustment"
    - "Conditional chart series: totalReturn line only renders when hasDividends is true"
    - "Gap fill area uses totalReturn dataKey so fill represents full return including dividends"

key-files:
  created: []
  modified:
    - src/lib/performance.ts
    - src/components/depot-performance-chart.tsx

key-decisions:
  - "Dividends are additive income — they increase totalReturn but do NOT change investedCapital"
  - "totalReturn dashed line only renders when depot has dividend transactions (no visual noise for non-dividend portfolios)"
  - "Gap fill area dataKey changed from marketValue to totalReturn so the colored area correctly shows total vs invested"

patterns-established:
  - "ChartPoint: dividendAccumulated running total + totalReturn = marketValue + dividendAccumulated"
  - "Tooltip: Total Return gain/loss uses totalReturn not marketValue for correctness"

requirements-completed: [RETN-01, RETN-02]

# Metrics
duration: 7min
completed: 2026-03-01
---

# Phase 15 Plan 05: Dividend Accumulation in Performance Graph Summary

**Running dividend accumulation in performance timeline with a conditional dashed total-return line and updated tooltip using totalReturn for gain/loss calculations**

## Performance

- **Duration:** 7 min
- **Started:** 2026-03-01T20:12:08Z
- **Completed:** 2026-03-01T20:19:00Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- ChartPoint interface extended with dividendAccumulated and totalReturn fields
- DIVIDEND transactions now processed in computePerformanceTimeline() replay loop (price * fxRate accumulated)
- Performance chart shows dashed totalReturn line above marketValue line when depot has dividend income
- Tooltip renamed Gain/Loss to Total Return and uses totalReturn for calculation; shows Dividends row when > 0
- Gap fill area updated to use totalReturn so the colored area represents full return vs invested capital

## Task Commits

Each task was committed atomically:

1. **Task 1: Add dividend accumulation to performance timeline** - `b5fdd5a` (feat)
2. **Task 2: Show total return line and dividends in chart** - `54ef904` (feat)

**Plan metadata:** (docs commit follows)

## Files Created/Modified
- `src/lib/performance.ts` - Added dividendAccumulated accumulator, DIVIDEND handling, dividendAccumulated/totalReturn in ChartPoint and points.push()
- `src/components/depot-performance-chart.tsx` - Conditional totalReturn dashed Line, updated tooltip (Dividends row + Total Return), gap fill uses totalReturn, isOverallPositive uses totalReturn

## Decisions Made
- Dividends are additive income: accumulate as a running total, do NOT adjust investedCapital
- The gap fill area's dataKey is totalReturn so the green/red fill shows total return vs invested capital (not just stock value vs invested)
- totalReturn line only renders when hasDividends is true — no visual change for non-dividend portfolios

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Git stash/unstash during build verification caused a linter to revert chart file changes. Reapplied all changes cleanly via Write tool.
- Next.js build encounters intermittent Turbopack race condition (ENOENT on _buildManifest.js.tmp.*) and a pre-existing routes.js type error in Next.js internals. Both are environment-level issues. TypeScript (`tsc --noEmit`) passes with zero errors. A baseline build (without my changes stashed) confirmed the ENOENT error is intermittent.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Performance chart now reflects true total return including dividend income
- Any depot with dividend transactions will show the dashed total return line automatically
- Depots with no dividends are visually unchanged (backward compatible)

---
*Phase: 15-returns-display-foundation*
*Completed: 2026-03-01*
