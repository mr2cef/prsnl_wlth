---
phase: 10-foundation-fixes
plan: 03
subsystem: ui, api
tags: [watchlist, dividends, polling, kpi, badge]

requires:
  - phase: 05-watchlist
    provides: WatchlistTable, WatchlistClient, watchlist page
  - phase: 08-dividend-calendar
    provides: DividendCalendarTable with DividendRow.currency
  - phase: 03-transactions-p-l
    provides: computeHoldings function
provides:
  - Watchlist "In Depot" badge for stocks user holds
  - Verified dividend currency display (native Dividend.currency)
  - KPI polling in DepotHoldingsSection for new stock valuations
affects: [11-display-enhancements, 12-portfolio-dashboard]

tech-stack:
  added: []
  patterns: [KPI polling pattern reused from watchlist-client]

key-files:
  created: []
  modified:
    - src/app/(app)/watchlist/page.tsx
    - src/components/watchlist-client.tsx
    - src/components/watchlist-table.tsx
    - src/components/depot-holdings-section.tsx

key-decisions:
  - "Dividend currency confirmed correct at data layer — no code changes needed for ANLX-02"
  - "KPI polling uses same /api/stocks/[ticker] endpoint and 500ms interval as watchlist"

patterns-established:
  - "ownedTickers flow: RSC queries -> client component threads -> table renders badge"
  - "KPI polling reused across watchlist-client and depot-holdings-section"

requirements-completed: [ANLX-01, ANLX-02, FIX-01]

duration: 5min
completed: 2026-02-28
---

# Plan 10-03: Data Correctness Summary

**Watchlist "In Depot" badge for held stocks, verified native dividend currency display, and KPI polling fix for new stock valuations**

## Performance

- **Duration:** 5 min
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- Watchlist page queries user's owned depot transactions and computes held tickers
- ownedTickers threaded through WatchlistClient to WatchlistTable
- "In Depot" Badge renders next to ticker for stocks user holds in any depot
- Dividend calendar currency verified correct (uses Dividend.currency from model, not depot currency)
- KPI polling added to DepotHoldingsSection — polls /api/stocks/[ticker] after transaction add until fundamentals appear
- Watchlist numeric columns (price, P/E, dividend yield) have tabular-nums
- Watchlist DCF links verified present

## Task Commits

1. **Task 1: Add "In Depot" badge to watchlist** - `623c0ee` (feat)
2. **Task 2: Verify dividend currency and fix valuation loading** - `81732c8` (fix)

## Files Created/Modified
- `src/app/(app)/watchlist/page.tsx` - Query owned tickers, pass to WatchlistClient
- `src/components/watchlist-client.tsx` - Thread ownedTickers prop
- `src/components/watchlist-table.tsx` - Render In Depot badge, tabular-nums on numerics
- `src/components/depot-holdings-section.tsx` - KPI polling after new stock transaction

## Decisions Made
- ANLX-02 (dividend currency) required no code changes — data path already correct
- Reused the same polling pattern from watchlist-client for consistency

## Deviations from Plan
None - plan executed exactly as written

## Issues Encountered
None

## Next Phase Readiness
- Data correctness verified, cross-feature connections established
- KPI polling pattern available for reuse in Phase 12 dashboard

---
*Phase: 10-foundation-fixes*
*Completed: 2026-02-28*
