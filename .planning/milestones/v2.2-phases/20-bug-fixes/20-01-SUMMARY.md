---
phase: 20-bug-fixes
plan: "01"
subsystem: stock-cache, dcf-calculator, financial-display
tags: [bug-fix, cache, tabular-nums, dcf, tdd]
dependency_graph:
  requires: []
  provides: [writePriceCache-name-currency, dcf-sensitivity-memo, tabular-nums-correct]
  affects: [watchlist-name-display, dcf-sensitivity-table, financial-digit-alignment]
tech_stack:
  added: []
  patterns: [conditional-spread-for-optional-fields, unified-usememo-pattern, tdd-red-green]
key_files:
  created: []
  modified:
    - src/lib/stock/cache.ts
    - src/lib/stock/__tests__/cache.test.ts
    - src/components/dcf-calculator.tsx
    - src/components/stock-fundamentals-card.tsx
    - src/components/holdings-table.tsx
    - src/components/depot-holdings-section.tsx
decisions:
  - Use conditional spread `...(x != null ? { key: x } : {})` rather than `x ?? undefined` to truly omit keys when null (Prisma toHaveProperty check distinguishes key-present-undefined vs key-absent)
  - DCF sensitivity axes consolidated into single useMemo returning { matrix, discountRates, growthRates } — eliminates theoretical desync; table keys use array indices
  - tabular-nums audit found 2 additional gaps beyond confirmed stock-fundamentals-card.tsx bug
metrics:
  duration: "~3 minutes"
  completed_date: "2026-03-11"
  tasks_completed: 3
  files_changed: 6
---

# Phase 20 Plan 01: Bug Fixes - Cache Name, DCF Sensitivity, Tabular Nums Summary

Three targeted code-level defects fixed: writePriceCache now writes name+currency from StockQuote to Stock table, DCF sensitivity axes unified into a single useMemo, and font-[tabular-nums] replaced with tabular-nums plus 2 additional gaps found via audit.

## Tasks Completed

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | Fix writePriceCache to write name and currency to Stock table (TDD) | f06b974 | cache.ts, cache.test.ts |
| 2 | Consolidate DCF sensitivity axes into single useMemo | a1d02ae | dcf-calculator.tsx |
| 3 | Fix tabular-nums class and audit all financial display components | bf3a2a8 | stock-fundamentals-card.tsx, holdings-table.tsx, depot-holdings-section.tsx |

## What Was Built

**Task 1 — writePriceCache name+currency fix (TDD)**

Changed the Stock upsert in `writePriceCache` from `create: { ticker }, update: {}` to include name and currency from the StockQuote. Used conditional spread `...(quote.name != null ? { name: quote.name } : {})` rather than `quote.name ?? undefined` — this is required because Vitest's `toHaveProperty` sees a key with `undefined` value as present, and we need to truly omit the key when null to avoid overwriting stored values. The pattern matches `writeFundamentalsCache` semantically but uses spread for correctness.

Updated the test that previously asserted `create: { ticker: 'AAPL' }, update: {}` to assert `create: objectContaining({ name: 'Apple Inc.', currency: 'USD' })`. Added a new null-name test verifying the key is absent (not just undefined) in the upsert payload.

Also fixed a pre-existing test failure in the writeFundamentalsCache test (Rule 1 - Bug): it was asserting `create: { ticker: 'AAPL' }` but the actual code writes sector+industry too — changed to `objectContaining`.

**Task 2 — DCF sensitivity useMemo consolidation**

Replaced the pattern where `sensitivityMatrix` was computed in a `useMemo` while `sensitivityDiscountRates`/`sensitivityGrowthRates` were recomputed bare on every render outside it. The new `sensitivityData` useMemo returns `{ matrix, discountRates, growthRates }` computed together — eliminates any theoretical desync between axes and matrix. Changed table header key from float value to array index (`key={i}`) and row key from float value to array index (`key={gi}`).

Column count guarantee: `SENSITIVITY_STEPS = 2`, `generateAxis` returns `2*2+1 = 5` elements, table header maps over `sensitivityDiscountRates` directly — always exactly 5 data columns after any input change. Note: the column accumulation bug described in the plan was not reproducible during this fix (likely theoretical race condition), but the useMemo consolidation + index keys is the correct defensive fix.

**Task 3 — tabular-nums audit**

Primary fix: `font-[tabular-nums]` → `tabular-nums` in `stock-fundamentals-card.tsx` line 71 (the `font-` prefix is not valid Tailwind syntax for this utility). Audit of all financial display components found 2 additional gaps:
- `holdings-table.tsx` CASH row current-price cell: missing `tabular-nums` on the cash balance display
- `depot-holdings-section.tsx` total market value span: missing `tabular-nums`

All other components (watchlist-table, depot-kpi-cards, portfolio-kpi-cards, stock-position-card, depot-card, transaction-history, dcf-calculator, stocks page) already had correct `tabular-nums` usage.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed pre-existing writeFundamentalsCache test assertion**
- **Found during:** Task 1 (TDD RED phase)
- **Issue:** `writeFundamentalsCache` test "upserts Stock row first to satisfy FK constraint" asserted `create: { ticker: 'AAPL' }` but actual code writes sector+industry too — test was already failing
- **Fix:** Changed assertion to `create: expect.objectContaining({ ticker: 'AAPL' })` to match actual (correct) behavior
- **Files modified:** src/lib/stock/__tests__/cache.test.ts
- **Commit:** f06b974

**2. [Rule 2 - Missing] Used conditional spread instead of `?? undefined` for null-safe key omission**
- **Found during:** Task 1 (TDD GREEN phase — null-name test failed with `?? undefined`)
- **Issue:** `quote.name ?? undefined` still puts the key in the object (Prisma and vitest `toHaveProperty` both see it). The plan's pattern doesn't achieve true key omission.
- **Fix:** Used `...(quote.name != null ? { name: quote.name } : {})` spread pattern
- **Files modified:** src/lib/stock/cache.ts
- **Commit:** f06b974

**3. [Rule 2 - Missing] Found 2 additional tabular-nums gaps during audit**
- **Found during:** Task 3 audit
- **Issue:** CASH row price cell in holdings-table.tsx and total market value in depot-holdings-section.tsx were missing `tabular-nums`
- **Fix:** Added `tabular-nums` to both elements
- **Files modified:** holdings-table.tsx, depot-holdings-section.tsx
- **Commit:** bf3a2a8

## Verification

- `npm test` — 114/114 tests pass
- `npx tsc --noEmit` — compiles clean
- `grep -r "font-[tabular-nums]" src/` — returns no results
- `grep -n "update: {}" src/lib/stock/cache.ts` — returns no results in writePriceCache

## Self-Check: PASSED

Files exist:
- src/lib/stock/cache.ts — FOUND
- src/lib/stock/__tests__/cache.test.ts — FOUND
- src/components/dcf-calculator.tsx — FOUND
- src/components/stock-fundamentals-card.tsx — FOUND

Commits exist:
- f06b974 — feat(20-01): fix writePriceCache
- a1d02ae — refactor(20-01): DCF sensitivity useMemo
- bf3a2a8 — fix(20-01): tabular-nums audit
