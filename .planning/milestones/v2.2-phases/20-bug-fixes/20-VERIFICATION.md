---
phase: 20-bug-fixes
verified: 2026-03-11T23:02:30Z
status: passed
score: 3/3 must-haves verified
re_verification: false
---

# Phase 20: Bug Fixes — Verification Report

**Phase Goal:** Three specific code-level defects are corrected so the app behaves as designed
**Verified:** 2026-03-11T23:02:30Z
**Status:** PASSED
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Watchlist ticker rows display the correct company name from the Yahoo API | VERIFIED | `writePriceCache` in `cache.ts` lines 66-73 upserts `name` and `currency` from `StockQuote` using conditional spread; `update: {}` is gone |
| 2 | DCF sensitivity table renders exactly 5 data columns after any input change | VERIFIED | Single `sensitivityData` useMemo (line 212) returns `{ matrix, discountRates, growthRates }`; `SENSITIVITY_STEPS = 2` guarantees `generateAxis` produces 5 elements; table header maps over `sensitivityDiscountRates` directly |
| 3 | All financial figures across holdings, watchlist, dashboard, and transactions render with tabular-nums digit alignment | VERIFIED | `font-[tabular-nums]` replaced with `tabular-nums` in `stock-fundamentals-card.tsx:71`; 2 additional gaps found and fixed in `holdings-table.tsx:222` and `depot-holdings-section.tsx:117`; no remaining `font-[tabular-nums]` in codebase |

**Score:** 3/3 truths verified

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/lib/stock/cache.ts` | `writePriceCache` writes name and currency to Stock upsert | VERIFIED | Lines 66-73: conditional spread pattern with `name` and `currency` in both `create` and `update`; `update: {}` eliminated |
| `src/lib/stock/__tests__/cache.test.ts` | Updated test asserting name+currency in Stock upsert | VERIFIED | Line 163: test "upserts Stock row with name and currency from quote" asserts `create: objectContaining({ name: 'Apple Inc.', currency: 'USD' })`; line 178: null-name test verifies key is absent (not just undefined) |
| `src/components/dcf-calculator.tsx` | Unified useMemo returning axes + matrix together | VERIFIED | Lines 211-265: single `sensitivityData` useMemo; destructured to `sensitivityMatrix`, `sensitivityDiscountRates`, `sensitivityGrowthRates`; table keys use array indices (`key={i}`, `key={gi}`) |
| `src/components/stock-fundamentals-card.tsx` | Correct tabular-nums class on KPI values | VERIFIED | Line 71: `tabular-nums` (no `font-` prefix) |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/lib/stock/cache.ts` | `prisma.stock.upsert` | `writePriceCache` update payload includes name and currency | WIRED | Pattern `update: stockFields` where `stockFields` contains `name` and `currency` from conditional spread at lines 66-73 |
| `src/components/dcf-calculator.tsx` | sensitivityMatrix rendering | Single useMemo returns axes + matrix; table uses index keys | WIRED | `sensitivityData.matrix`, `.discountRates`, `.growthRates` all sourced from single useMemo; table header `key={i}`, row `key={gi}` confirmed at lines 516, 524 |

---

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| FIX-01 | 20-01-PLAN.md | Watchlist name column displays correct stock name (API-level fix) | SATISFIED | `writePriceCache` now writes `name` from `StockQuote` to `Stock.name`; test at line 163 of `cache.test.ts` asserts the upsert payload; commit f06b974 |
| FIX-02 | 20-01-PLAN.md | DCF sensitivity table doesn't accumulate extra columns on input change | SATISFIED | Axes unified into single `sensitivityData` useMemo; index-based table keys eliminate React key collision; `SENSITIVITY_STEPS=2` structurally guarantees 5 columns; commit a1d02ae |
| FIX-03 | 20-01-PLAN.md | `tabular-nums` applied consistently across all financial display components | SATISFIED | `font-[tabular-nums]` removed from entire codebase (grep returns no results); 2 additional gaps fixed in audit; commit bf3a2a8 |

No orphaned requirements: all three FIX IDs declared in `20-01-PLAN.md` frontmatter are present in `REQUIREMENTS.md` and accounted for.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/components/dcf-calculator.tsx` | 300, 320 | `placeholder="..."` | INFO | HTML `<input placeholder>` attributes — legitimate UI, not stub code |

No blockers or warnings found.

---

### Human Verification Required

#### 1. Watchlist name column — live data

**Test:** Open the watchlist page after cache invalidation forces a Yahoo Finance fetch
**Expected:** Company name column shows "Apple Inc." (or equivalent) rather than null/blank
**Why human:** Requires a live Yahoo Finance API call and database round-trip; can't verify end-to-end data flow without running the app

#### 2. DCF sensitivity table — column count after input change

**Test:** Open the stock analysis page for any ticker, change the discount rate input, observe the sensitivity table
**Expected:** Table always shows exactly 5 data columns — no accumulation, no fewer
**Why human:** Column accumulation was described as a rendering artifact in the browser; static code analysis confirms the structural guarantee but cannot reproduce or dismiss the original symptom

---

### Gaps Summary

None. All three defects are corrected at the code level:

- **FIX-01:** `writePriceCache` previously issued `create: { ticker }, update: {}` — name was never written. Now uses conditional spread to include `name` and `currency` from `StockQuote` in both `create` and `update`, omitting keys entirely when null to avoid overwriting stored values.
- **FIX-02:** Sensitivity axes were recomputed bare on each render outside `useMemo` while the matrix was memoized — a theoretical desync path. Both are now unified in a single `sensitivityData` useMemo. `SENSITIVITY_STEPS = 2` means `generateAxis` always returns exactly 5 elements; the table header maps over that array directly.
- **FIX-03:** Tailwind class `font-[tabular-nums]` (invalid syntax) replaced with `tabular-nums`. Audit of all 11 financial display components found 2 additional gaps in `holdings-table.tsx` (CASH row price cell) and `depot-holdings-section.tsx` (total market value span), both fixed.

Test suite: 30/30 cache tests pass. TypeScript compilation: clean (no errors).

---

_Verified: 2026-03-11T23:02:30Z_
_Verifier: Claude (gsd-verifier)_
