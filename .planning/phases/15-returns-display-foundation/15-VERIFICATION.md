---
phase: 15-returns-display-foundation
status: passed
verified: "2026-03-01"
---

# Phase 15: Returns & Display Foundation - Verification

## Phase Goal
Users see accurate total return figures that include dividend income, and all financial numbers display with proper formatting throughout the app.

## Requirements Verification

| Req ID | Description | Status | Evidence |
|--------|-------------|--------|----------|
| RETN-01 | Holdings P&L includes dividend income | PASSED | Depot page aggregates DIVIDEND transactions per ticker; totalPnl = capitalGain + dividendsReceived |
| RETN-02 | Holdings table and KPI cards display total return % | PASSED | Column headers renamed to "Total P&L" / "Total Return"; DepotKpiCards accepts totalDividends prop |
| PLSH-01 | Compact number notation (k/M) | PASSED | formatNumber in src/lib/format.ts: 12.5k, 1.2M; 29 tests pass |
| PLSH-02 | Thousand separators in input fields | PASSED | Bulk form inputs use onBlur/onFocus formatting with formatInputDisplay/stripFormatting |
| PLSH-03 | Bulk dialog wider desktop, hidden mobile | PASSED | Dialog already max-w-5xl; buttons wrapped in hidden sm:flex |
| PLSH-04 | Shared/public depots visually distinguished | PASSED | DepotCard has border-l-4 blue-500/50 for public, amber-500/50 for shared (non-owned) |
| HSKP-01 | Dead code deleted | PASSED | watchlist-actions.tsx deleted; no import references existed |
| HSKP-02 | Migration docs in README | PASSED | README.md has Database Setup section with prisma migrate deploy |

## Must-Haves Check

### Success Criteria from Roadmap
1. [x] Holdings P&L column shows total return % (capital gain + dividends received) alongside unrealised P&L %, and depot KPI cards reflect total return
2. [x] All financial figures throughout the app display with thousand separators and compact k/M notation where appropriate
3. [x] Bulk entry dialog is wider on desktop screens and bulk action buttons are hidden on mobile
4. [x] Shared and public depot cards are visually distinguishable from owned private depots
5. [x] Dead code (watchlist-actions.tsx) is deleted and database migration step is documented in setup instructions

## Build & Test Results
- `npx next build`: PASSED (all routes compile)
- `npx vitest run`: 96/96 tests pass (7 test files, 0 failures)

## Score: 8/8 requirements verified

## Status: PASSED
