---
phase: 03-transactions-p-l
plan: "01"
subsystem: testing
tags: [wacb, prisma-decimal, vitest, holdings, portfolio-accounting]

# Dependency graph
requires:
  - phase: 02-stock-data-cache
    provides: Prisma.Decimal in project runtime; confirmed import path @/generated/prisma/client
provides:
  - Pure WACB computeHoldings function with Holding and TxnInput interfaces
  - Test suite covering all 8 WACB behavior cases
affects:
  - 03-02 (transaction API route uses computeHoldings indirectly)
  - 03-03 (depot page Server Component calls computeHoldings to render holdings table)

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "WACB computeHoldings: pure function, sorted TxnInput[] -> Map<string, Holding>, no I/O"
    - "Prisma.Decimal arithmetic exclusively: .plus()/.minus()/.times()/.dividedBy() — never native JS operators"
    - "Defensive SELL: skip if no prior BUY; skip if would produce negative quantity (oversell)"
    - "Complete SELL: holdings.delete(ticker) rather than storing zero-qty entry"
    - "Test helper buildTxn() pattern for concise Decimal-typed test input construction"

key-files:
  created:
    - src/lib/holdings.ts
    - src/lib/__tests__/holdings.test.ts
  modified: []

key-decisions:
  - "computeHoldings closes position with holdings.delete(ticker) — no zero-qty sentinel in map; filter loop is a safety net only"
  - "TxnInput exported as named interface (not just internal) — allows callers to type-check input before passing to function"
  - "SELL oversell check: newQty.isNegative() skip — data error in input, not a crash"

patterns-established:
  - "Pure financial computation: no I/O in computeHoldings; fetch data before calling, pass as typed array"
  - "Decimal arithmetic: always .plus()/.minus()/.times()/.dividedBy() — comments use math notation but code never uses native operators on Decimal"

requirements-completed:
  - TXN-02

# Metrics
duration: 2min
completed: 2026-02-23
---

# Phase 03 Plan 01: WACB Engine Summary

**Weighted average cost basis engine as a pure TypeScript function: computeHoldings replays TxnInput[] via Prisma.Decimal arithmetic with full TDD coverage (8 cases, all green)**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-02-23T21:06:57Z
- **Completed:** 2026-02-23T21:08:11Z
- **Tasks:** 1 (TDD: RED + GREEN commits)
- **Files modified:** 2

## Accomplishments

- Implemented WACB computeHoldings as a pure function with zero I/O dependencies
- All 8 behavior cases verified passing: single BUY with fees, two-BUY weighted average, partial SELL, complete SELL, SELL without prior BUY, oversell, two tickers independent, zero fees
- No native JS arithmetic on Prisma Decimal values — all math via .plus()/.minus()/.times()/.dividedBy()
- TypeScript type check passes with no errors (tsc --noEmit clean)

## Task Commits

Each task was committed atomically following TDD:

1. **RED: Failing test suite** - `b93dfea` (test)
2. **GREEN: computeHoldings implementation** - `7202d3f` (feat)

_Note: No REFACTOR commit needed — implementation was clean on first pass._

## Files Created/Modified

- `src/lib/holdings.ts` - Pure WACB function exporting `computeHoldings`, `Holding`, `TxnInput`
- `src/lib/__tests__/holdings.test.ts` - 8-case vitest test suite with `buildTxn` helper

## Decisions Made

- `computeHoldings` closes position with `holdings.delete(ticker)` rather than storing a zero-qty sentinel — map only contains active positions; zero-qty filter loop at end is a safety net
- `TxnInput` exported as named interface (not internal) — callers can type-check before passing to function
- SELL oversell: `newQty.isNegative()` → skip (not throw) — graceful handling of bad data in input

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `computeHoldings` and `Holding` / `TxnInput` interfaces ready for import in 03-02 (transaction API) and 03-03 (depot page Server Component)
- Test suite locked in; any future changes to holdings.ts must keep all 8 cases green

---
*Phase: 03-transactions-p-l*
*Completed: 2026-02-23*

## Self-Check: PASSED

- FOUND: src/lib/holdings.ts
- FOUND: src/lib/__tests__/holdings.test.ts
- FOUND: .planning/phases/03-transactions-p-l/03-01-SUMMARY.md
- Commits verified: b93dfea (test RED), 7202d3f (feat GREEN), f1e6379 (docs)
