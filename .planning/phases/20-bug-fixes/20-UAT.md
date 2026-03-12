---
status: diagnosed
phase: 20-bug-fixes
source: 20-01-SUMMARY.md
started: 2026-03-11T22:00:00Z
updated: 2026-03-11T22:05:00Z
---

## Current Test
<!-- OVERWRITE each test - shows where we are -->

[testing complete]

## Tests

### 1. Watchlist Name Display
expected: Open the Watchlist page. Each ticker row should display the correct company name in the Name column (e.g., "Apple Inc." for AAPL). Names should not be null, empty, or showing wrong data.
result: issue
reported: "It works, but I get this error: data.fundamentals.peRatio.toFixed is not a function at watchlist-client.tsx:55. peRatio from API is a string not a number, so .toFixed(2) fails on KPI polling after adding a new stock."
severity: major

### 2. DCF Sensitivity Table Columns
expected: Open any stock's analysis page (e.g., /stocks/AAPL). Scroll to the DCF sensitivity table. Change the discount rate or terminal growth rate input. The table should always show exactly 5 data columns and 5 data rows. No extra columns should appear or accumulate after repeated input changes.
result: pass

### 3. Tabular-Nums on Financial Figures
expected: Check financial figures across these views: Holdings table, Watchlist table, Portfolio dashboard, Transaction history, Stock analysis page. All currency amounts, percentages, and ratios should have aligned digits (monospaced numbers). Numbers in columns should line up vertically. Inspect the CASH row in holdings and the total market value to confirm digit alignment.
result: pass

## Summary

total: 3
passed: 2
issues: 1
pending: 0
skipped: 0

## Gaps

- truth: "Watchlist KPI polling works without errors after adding a new stock"
  status: failed
  reason: "User reported: data.fundamentals.peRatio.toFixed is not a function at watchlist-client.tsx:55. peRatio from API comes as string, .toFixed(2) fails."
  severity: major
  test: 1
  root_cause: "peRatio and dividendYield from /api/stocks/[ticker] are Prisma Decimal values serialized as strings. watchlist-client.tsx:55 calls .toFixed(2) on the string, which is a Number method. Fix: wrap with Number() before .toFixed()."
  artifacts:
    - path: "src/components/watchlist-client.tsx"
      issue: "Lines 55 and 58 call .toFixed() on string values from API"
  missing:
    - "Wrap data.fundamentals.peRatio and dividendYield with Number() before .toFixed()"
  debug_session: ""
