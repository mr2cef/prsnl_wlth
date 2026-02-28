---
phase: 03-transactions-p-l
plan: "03"
subsystem: ui
tags: [react, nextjs, shadcn, prisma, holdings, transactions, wacb]

# Dependency graph
requires:
  - phase: 03-transactions-p-l plan 03-01
    provides: computeHoldings() WACB engine and HoldingPosition type
  - phase: 03-transactions-p-l plan 03-02
    provides: POST /api/depots/[id]/transactions API endpoint
provides:
  - Depot page displaying live holdings table with WACB-computed quantities and avg cost
  - Transaction history table showing all BUY/SELL transactions in chronological order
  - AddTransactionDialog form component for entering BUY/SELL transactions
  - Holdings serialization pattern for RSC boundary (Decimal → string)
  - Parallel quote fetching for held tickers via getCachedQuote
affects:
  - 03.1-ticker-search (AddTransactionDialog is the entry point for ticker search UX)
  - future P&L phases (unrealizedPnl, unrealizedPnlPct display columns already wired)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - RSC boundary serialization — Decimal.toFixed() before passing as props to Client Components
    - Parallel getCachedQuote via Promise.all for all held tickers
    - router.refresh() pattern for Client Component to trigger RSC re-render after mutation
    - canWriteShare check via prisma.depotShare.findFirst — write access extends to depot share users

key-files:
  created:
    - src/components/holdings-table.tsx
    - src/components/transaction-history.tsx
    - src/components/add-transaction-dialog.tsx
  modified:
    - src/app/(app)/depots/[id]/page.tsx

key-decisions:
  - "HoldingRow props are all strings (not Decimal) — Decimal objects cannot cross RSC boundary"
  - "canWriteShare query reuses depot share pattern from 01.1-02 — write-share grants Add Transaction access"
  - "Graceful N/A for unavailable quotes — null currentPrice/unrealizedPnl never causes crash"
  - "transactionRows sorted ASC for WACB replay correctness, then passed DESC-order to TransactionHistory display"

patterns-established:
  - "RSC-to-Client serialization: call .toFixed() / .toISOString() on all Decimal/Date values before props"
  - "Parallel quote fetch: Promise.all(tickers.map(t => getCachedQuote(t))) then Map for O(1) lookup"
  - "Write-guard in RSC: isOwner || canWriteShare before rendering mutation UI"

requirements-completed: [TXN-01, TXN-02, TXN-03]

# Metrics
duration: ~10min
completed: 2026-02-24
---

# Phase 3 Plan 03: Depot Page UI with Live Holdings + Transaction History Summary

**Live depot page wiring WACB engine to HoldingsTable, TransactionHistory, and AddTransactionDialog components with graceful N/A for unavailable stock quotes**

## Performance

- **Duration:** ~10 min
- **Started:** 2026-02-24T22:00:00Z
- **Completed:** 2026-02-24T22:19:00Z
- **Tasks:** 3 (2 auto + 1 human-verify checkpoint)
- **Files modified:** 4

## Accomplishments
- Created HoldingsTable component with color-coded unrealized P&L (green/red/N/A) using shadcn Table
- Created TransactionHistory component with BUY/SELL badges and date-fns date formatting
- Created AddTransactionDialog with react-hook-form + zod validation, POSTs to API, calls router.refresh()
- Rebuilt depot page Server Component to compute holdings via WACB, fetch quotes in parallel, serialize for RSC boundary
- Human-verified BUY/SELL transaction flow in browser — WACB math confirmed correct

## Task Commits

Each task was committed atomically:

1. **Task 1: Create display components** - `f3e4d2f` (feat)
2. **Task 2: Rebuild depot page with live data** - `50ed135` (feat)
3. **Task 3: Human verification checkpoint** - approved by user

## Files Created/Modified
- `src/components/holdings-table.tsx` - HoldingsTable Client Component with P&L coloring and empty state
- `src/components/transaction-history.tsx` - TransactionHistory Client Component with BUY/SELL badges
- `src/components/add-transaction-dialog.tsx` - AddTransactionDialog with zod form, POST, router.refresh()
- `src/app/(app)/depots/[id]/page.tsx` - Depot page rebuilt with holdings computation, quote fetching, RSC serialization

## Decisions Made
- HoldingRow props are all strings (not Decimal) — Decimal objects cannot cross RSC boundary; .toFixed() called at RSC boundary before passing props
- canWriteShare query reuses depot share pattern from Phase 01.1-02 — write-share grants Add Transaction access parity with owner
- Graceful N/A for unavailable quotes — null currentPrice/unrealizedPnl/unrealizedPnlPct display as "N/A" with muted text, never crashes

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - all 8 WACB vitest tests passed, TypeScript compiled clean, browser verification confirmed correct WACB math.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
- Phase 3 complete: WACB engine (03-01), transaction API (03-02), depot page UI (03-03) all shipped
- Phase 03.1 (ticker search in AddTransactionDialog) ready to begin — AddTransactionDialog is the integration point
- AddTransactionDialog currently uses free-text Ticker input; 03.1 will replace with searchable autocomplete

---
*Phase: 03-transactions-p-l*
*Completed: 2026-02-24*
