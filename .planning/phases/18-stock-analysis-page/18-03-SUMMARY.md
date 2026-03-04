---
phase: 18-stock-analysis-page
plan: "03"
subsystem: ui
tags: [react, nextjs, prisma, holdings, watchlist, transactions]

# Dependency graph
requires:
  - phase: 18-02
    provides: Stock analysis page with chart, fundamentals, company info, DCF
  - phase: 18-01
    provides: /stocks/[ticker] route, TickerSearch, StockPriceChart
provides:
  - StockPositionCard: per-depot holdings breakdown with P&L
  - StockHeaderActions: watchlist toggle and buy button
  - Complete stock analysis page with all interactive features
affects: [phase-19, any future portfolio/holdings UI]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - computeHoldings per-depot grouping for position display
    - Controlled dialog open state via hidden wrapper div to suppress internal trigger
    - AddTransactionDialog initialValues pre-fill extended to add mode (not just edit)

key-files:
  created:
    - src/components/stock-position-card.tsx
    - src/components/stock-header-actions.tsx
  modified:
    - src/app/(app)/stocks/[ticker]/page.tsx
    - src/components/add-transaction-dialog.tsx

key-decisions:
  - "AddTransactionDialog wrapped in hidden div to suppress internal trigger button while using controlled open state — dialog portal renders outside the hidden div so it still displays correctly"
  - "AddTransactionDialog useEffect extended to pre-fill form in add mode when initialValues provided — enables Buy button pre-fill with ticker/price from stock page"
  - "Per-depot market value display uses depot currency, not stock currency — avoids cross-currency aggregation pitfall when user holds same stock across depots in different currencies"

patterns-established:
  - "Position card: render null if no positions (parent-controlled, not internal conditional)"
  - "Header actions layout: TickerSearch + StockHeaderActions stacked in right column on desktop"

requirements-completed: [STCK-01, STCK-02, STCK-03, STCK-04]

# Metrics
duration: 15min
completed: 2026-03-04
---

# Phase 18 Plan 03: Position Card, Watchlist Toggle, Buy Button Summary

**Per-depot position card with P&L, watchlist badge toggle via API, and buy button opening pre-filled AddTransactionDialog — completing all interactive features of the stock analysis page**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-03-04T21:32:49Z
- **Completed:** 2026-03-04T21:47:00Z
- **Tasks:** 2 auto + 1 checkpoint (auto-approved)
- **Files modified:** 4

## Accomplishments
- StockPositionCard shows per-depot position breakdown (qty, avg cost, market value, P&L) for owned stocks
- StockHeaderActions renders watchlist toggle (Eye icon badge/button) and Buy button with depot selector for multi-depot users
- Watchlist toggle calls POST/DELETE API and updates state optimistically without page reload
- Buy button opens AddTransactionDialog pre-filled with ticker, current price, and currency
- Stock page queries watchlist entry, user depots, and stock transactions in single Promise.all

## Task Commits

Each task was committed atomically:

1. **Task 1: Create StockPositionCard and StockHeaderActions components** - `4609e21` (feat)
2. **Task 2: Wire position card and header actions into stock page** - `37e6ba4` (feat)

## Files Created/Modified
- `src/components/stock-position-card.tsx` - Presentational position display across depots with P&L coloring
- `src/components/stock-header-actions.tsx` - Client component with watchlist toggle and buy button
- `src/app/(app)/stocks/[ticker]/page.tsx` - Added 3 new queries, position computation, and new component rendering
- `src/components/add-transaction-dialog.tsx` - Extended initialValues pre-fill to work in add mode (not just edit mode)

## Decisions Made
- Hidden div wrapper around AddTransactionDialog to suppress internal "Add Transaction" trigger button while maintaining controlled open state — dialog portal renders outside the hidden div
- Extended AddTransactionDialog useEffect to also pre-fill in add mode when initialValues provided — minimal change enabling Buy button UX without a new dialog
- Market value and P&L displayed in depot currency (not stock currency) for multi-depot scenarios, preventing cross-currency aggregation

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Extended AddTransactionDialog to support initialValues pre-fill in add mode**
- **Found during:** Task 1 (StockHeaderActions implementation)
- **Issue:** AddTransactionDialog useEffect only ran form.reset() in edit mode — add mode ignored initialValues, so pre-filling ticker/price wouldn't work
- **Fix:** Changed useEffect condition from `isOpen && isEdit && initialValues` to `isOpen && initialValues` — runs when dialog opens and initialValues exists
- **Files modified:** src/components/add-transaction-dialog.tsx
- **Verification:** TypeScript compiles, build succeeds
- **Committed in:** 4609e21 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (Rule 1 - bug fix)
**Impact on plan:** Required for the Buy button pre-fill to work correctly. Minimal change, backward compatible.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Phase 18 fully complete: all 4 requirements (STCK-01 through STCK-04) delivered
- Stock analysis page at /stocks/[ticker] is the complete value investor research hub
- Phase 19 (Bulk Dialog & Chart Redesign) can begin immediately

---
*Phase: 18-stock-analysis-page*
*Completed: 2026-03-04*
