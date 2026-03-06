---
phase: 15-returns-display-foundation
plan: 01
status: complete
started: "2026-03-01"
completed: "2026-03-01"
---

# Plan 15-01: Shared Number Formatting Utility — Summary

## What Was Built
Created `src/lib/format.ts` with three exported functions: `formatNumber()`, `formatCurrency()`, and `formatPercent()`. These provide consistent en-US locale formatting with compact notation (k/M suffixes) for numbers >= 10,000 and currency symbol as suffix.

Updated `formatKpi()` in `src/lib/format-kpi.ts` to delegate to the new `formatNumber()`, replacing raw `toFixed()` calls.

## Key Decisions
- Compact threshold at 10,000 (per CONTEXT.md)
- Custom compact implementation (not Intl compact-display) for exact control over suffix style (lowercase k/M, currency suffix)
- Currency symbol cached per code to avoid repeated Intl instantiation
- `formatPercent` always shows sign prefix (+/-) for consistency

## Key Files

### Created
- `src/lib/format.ts` — shared formatting utility
- `src/lib/__tests__/format.test.ts` — 29 test cases

### Modified
- `src/lib/format-kpi.ts` — delegates to formatNumber
- `src/lib/__tests__/format-kpi.test.ts` — updated expectations

## Test Results
- 29 format.test.ts tests: all pass
- 8 format-kpi.test.ts tests: all pass
- 96 total tests: all pass (no regressions)

## Self-Check: PASSED
- [x] formatNumber with thousand separators (1,234.56)
- [x] formatNumber with compact k notation (12.5k)
- [x] formatNumber with compact M notation (1.2M)
- [x] formatCurrency with suffix (12.5k€)
- [x] formatPercent with sign (+12.35%)
- [x] formatKpi delegates to formatNumber
- [x] All tests pass
