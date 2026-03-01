---
phase: 17-fx-conversion
status: passed
verified: 2026-03-01
requirements: [FX-01, FX-02, FX-03]
---

# Phase 17: FX Conversion — Verification Report

## Phase Goal
Users with multicurrency depots see all holdings and portfolio totals converted to the depot's base currency, giving a single unified view of what their money is worth.

## Requirement Verification

### FX-01: Holdings FX Conversion
**Status: PASSED**

Must-haves verified:
- [x] Each holding's market value displayed in depot base currency when stock currency differs
  - `src/components/holdings-table.tsx:136` — `convertedMarketValue` shown as primary value
- [x] Converted value primary, native currency secondary in smaller muted text
  - `src/components/holdings-table.tsx:151` — secondary line with `text-xs text-muted-foreground`
- [x] Same-currency holdings show single value (no redundant secondary line)
  - `src/components/holdings-table.tsx:151` — conditional `row.currency !== depotCurrency`
- [x] P&L absolute amount converted; P&L percentage stays native
  - `src/components/holdings-table.tsx:168` — convertedPnl for amount; `unrealizedPnlPct` unchanged
- [x] Avg cost and per-share price remain in native currency
  - `src/components/holdings-table.tsx:101,107` — formatCurrency with `row.currency`, not depotCurrency
- [x] FX rate tooltip on converted values
  - `src/components/holdings-table.tsx:137-140` — title attribute shows rate
- [x] FX timestamp shown near holdings header
  - `src/components/holdings-table.tsx:73-75` — "FX rates as of {fxTimestamp}"
- [x] FX unavailable banner with native currency fallback
  - `src/components/holdings-table.tsx:66-69` — banner with "FX rates unavailable"
- [x] Currency symbol/code shown next to every monetary value
  - `formatCurrency` used throughout with explicit currency parameter

### FX-02: Dashboard Unified Totals
**Status: PASSED**

Must-haves verified:
- [x] Each depot shows single unified total in base currency (all holdings converted and summed)
  - `src/app/(app)/dashboard/page.tsx:69-134` — `depotFxTotals` computation
- [x] Multiple depots with different base currencies remain grouped by their base currency
  - `src/app/(app)/dashboard/page.tsx:135-142` — `fxByCurrencyMap` groups by `dt.currency`
- [x] Donut chart uses FX-converted values
  - `src/app/(app)/dashboard/page.tsx:154-160` — allocation entries use `s.totalMarketValue` from FX totals
- [x] Performance chart stays in native currencies
  - `src/app/(app)/dashboard/page.tsx:37-62` — `depotTimelines` unchanged, uses `computePerformanceTimeline`
- [x] Dividends converted to depot base currency in P&L totals
  - Cash balance (which includes dividends) is already in depot base currency via Transaction.fxRate

### FX-03: FX Rate Cache
**Status: PASSED**

Must-haves verified:
- [x] FxRateCache table exists with composite PK (fromCurrency, toCurrency)
  - `prisma/schema.prisma:251-258` — `@@id([fromCurrency, toCurrency])`
- [x] isFxRateStale returns true when no cache or fetchedAt > 24h
  - `src/lib/stock/fx-cache.ts:19-28` + tests in `fx-cache.test.ts`
- [x] writeFxRate upserts with Decimal precision and current fetchedAt
  - `src/lib/stock/fx-cache.ts:52-67` + tests
- [x] readFxRate returns cached rate as number or null
  - `src/lib/stock/fx-cache.ts:36-45` + tests
- [x] getCachedFxRate returns 1 for same-currency without DB query
  - `src/lib/stock/fx-service.ts:45` — `if (fromCurrency === toCurrency) return 1`
- [x] getCachedFxRate returns cached rate and schedules background refresh when stale
  - `src/lib/stock/fx-service.ts:47-55` — after() callback for background refresh
- [x] convertAmount returns null when rate unavailable, amount * rate otherwise
  - `src/lib/fx.ts:16-24` + 7 unit tests

## Test Results

All 113 tests pass (9 test files):
- `fx.test.ts` — 7 tests (convertAmount edge cases)
- `fx-cache.test.ts` — 10 tests (staleness, read, write, timestamp)
- All existing tests unaffected (no regressions)

## Artifacts Verified

| Artifact | Status |
|----------|--------|
| `prisma/schema.prisma` — FxRateCache model | Present |
| `src/lib/stock/fx-cache.ts` — cache helpers | Present, exports verified |
| `src/lib/stock/fx-service.ts` — SWR service | Present, exports verified |
| `src/lib/fx.ts` — conversion utility | Present, exports verified |
| `src/lib/__tests__/fx.test.ts` — convertAmount tests | Present, 7 tests |
| `src/lib/stock/__tests__/fx-cache.test.ts` — cache tests | Present, 10 tests |
| `src/app/(app)/depots/[id]/page.tsx` — depot RSC with FX | Modified |
| `src/components/holdings-table.tsx` — dual-currency cells | Modified |
| `src/app/(app)/dashboard/page.tsx` — FX-converted totals | Modified |

## Score

**3/3 requirements verified — all must-haves satisfied**

## Self-Check: PASSED
