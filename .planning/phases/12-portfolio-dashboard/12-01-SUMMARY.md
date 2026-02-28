---
phase: 12-portfolio-dashboard
plan: 01
subsystem: ui
tags: [next, recharts, prisma, portfolio, performance]

requires:
  - phase: 11-display-enhancements
    provides: PriceSparkline component and computePerformanceTimeline patterns
provides:
  - PortfolioKpiCards component with CurrencyGroupSummary interface
  - Dashboard RSC fetching all owned depot transactions in parallel
  - Currency-group aggregation (totalMarketValue, totalInvested, pnl, pnlPct)
  - depotSummaryMap for per-depot DepotCard prop lookup
affects: 12-portfolio-dashboard (plan 12-03)

tech-stack:
  added: []
  patterns:
    - "computePerformanceTimeline called in parallel for all depots via Promise.all"
    - "Currency grouping: Map<string, DepotSummary[]> — no cross-currency summing"
    - "PortfolioKpiCards: server component accepting pre-aggregated CurrencyGroupSummary"

key-files:
  created:
    - src/components/portfolio-kpi-cards.tsx
  modified:
    - src/app/(app)/dashboard/page.tsx

key-decisions:
  - "Removed take: 6 limit from depot query — portfolio totals need all owned depots"
  - "ownerId: session.user.id only — no OR clause (shared depots must not inflate totals)"
  - "computePerformanceTimeline with 30-day window for per-depot summaries"

patterns-established:
  - "depotSummaryMap: Map<depotId, {marketValue, pnlPct, sparklineData}> for O(1) prop lookup"
  - "CurrencyGroupSummary: plain number interface for RSC→client boundary safety"

requirements-completed:
  - DASH-01
  - DASH-04

duration: 4min
completed: 2026-02-28
---

# Phase 12 Plan 01: Portfolio KPI Cards Summary

**Portfolio-level KPI cards (Total Market Value, Total P&L, Total Return %) with per-currency-group aggregation from parallel depot timeline computation in the dashboard RSC**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-28T21:38:16Z
- **Completed:** 2026-02-28T21:42:47Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Created `PortfolioKpiCards` component with 3-card layout matching `DepotKpiCards` pattern
- Exported `CurrencyGroupSummary` interface (plain numbers — serializable across RSC boundary)
- Removed `take: 6` limit from dashboard depot query to include all owned depots
- Added parallel `computePerformanceTimeline()` calls for all depots using `Promise.all`
- Implemented currency-group aggregation with separate totals per currency (EUR/USD never mixed)
- Added `depotSummaryMap` for O(1) per-depot prop lookup in DepotCard rendering

## Task Commits

1. **Task 1: Create PortfolioKpiCards component** - `7d187a1` (feat)
2. **Task 2: Update dashboard RSC** - `91e3dcd` (feat)

## Files Created/Modified
- `src/components/portfolio-kpi-cards.tsx` — PortfolioKpiCards + CurrencyGroupSummary export
- `src/app/(app)/dashboard/page.tsx` — RSC with parallel fetch, aggregation, KPI rendering

## Decisions Made
- PortfolioKpiCards is a server component (no interactivity needed — pure display)
- depotSummaryMap built after Promise.all so it's available for both KPI and DepotCard rendering
- Currency group sub-label ("EUR Portfolio") only shown when multiple currency groups exist

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Plan 12-02 (DepotCard props) executed before 12-01 Task 2 build check**
- **Found during:** Task 2 (dashboard RSC update)
- **Issue:** Dashboard page passed `marketValue`, `pnlPct`, `sparklineData` to DepotCard before 12-02 added those props — TypeScript build error
- **Fix:** Executed Plan 12-02 tasks inline before committing dashboard page changes. Both plans were Wave 1 (parallel intent) so order does not affect design.
- **Files modified:** src/components/depot-card.tsx, src/components/market-value-sparkline.tsx
- **Verification:** npm run build passes cleanly after 12-02 additions
- **Committed in:** f6626af, 449b898 (12-02 task commits)

---

**Total deviations:** 1 auto-fixed (1 blocking — execution ordering for parallel wave plans)
**Impact on plan:** No scope change. Wave 1 plans were correctly designed as parallel; sequential execution required ordering adjustment only.

## Issues Encountered
None

## Next Phase Readiness
- PortfolioKpiCards rendering on dashboard with currency-group totals
- depotSummaryMap available for Plan 12-03 allocation chart wiring
- DepotCard extended with portfolio props (from 12-02)

---
*Phase: 12-portfolio-dashboard*
*Completed: 2026-02-28*
