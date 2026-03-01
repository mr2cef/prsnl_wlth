---
status: complete
phase: 15-returns-display-foundation
source: 15-01-SUMMARY.md, 15-02-SUMMARY.md, 15-03-SUMMARY.md
started: 2026-03-01T12:00:00Z
updated: 2026-03-01T12:15:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Holdings Table Column Labels
expected: Open a depot with holdings. The holdings table shows columns labeled "Total P&L" and "Total Return" (not "Unrealized P&L" or "P&L %").
result: pass

### 2. Dividends Included in Total Return
expected: For a holding that has received dividends, the "Total P&L" column includes dividend income on top of capital gains. The value should be higher than just (current price - avg cost) * quantity.
result: issue
reported: "yes, but the graph ist not adjusted"
severity: major

### 3. Number Formatting — Thousand Separators
expected: Financial values across the app use en-US locale: commas for thousands (e.g. 1,234.56), period for decimal. Check KPI cards and holdings table values.
result: issue
reported: "too many floating numbers. two ist enough. currenctly the price is 4 digits"
severity: minor

### 4. Compact Notation for Large Numbers
expected: KPI cards or summary values >= 10,000 display with compact notation: lowercase k suffix (e.g. 12.5k) or M suffix (e.g. 1.2M). Currency symbol appears as suffix (e.g. 12.5k€).
result: pass

### 5. Percent Formatting with Sign
expected: Percentage values (like Total Return %) show a sign prefix: positive values show "+" (e.g. +12.35%), negative values show "-" (e.g. -3.21%).
result: pass

### 6. Bulk Buttons Hidden on Mobile
expected: On a mobile-width screen (< 640px), the bulk entry and CSV import buttons on the depot page are not visible. On desktop width they appear normally.
result: issue
reported: "dektop is still too narrow"
severity: minor

### 7. Thousand Separators in Bulk Form Inputs
expected: In the bulk transaction form, type a number >= 1000 in quantity/price/amount/fees fields and click away (blur). The value reformats with thousand separators (e.g. 1,234). Clicking back into the field strips the formatting for editing.
result: issue
reported: "bulk transaction is basically unusable, because popup is too small"
severity: major

### 8. Non-Owned Depot Visual Distinction
expected: On the portfolio/depots list, non-owned depots show a colored left border: blue for public depots, amber for shared depots. Owned depots have no colored border.
result: pass

## Summary

total: 8
passed: 4
issues: 4
pending: 0
skipped: 0

## Gaps

- truth: "Performance graph includes dividends in total return visualization"
  status: failed
  reason: "User reported: yes, but the graph ist not adjusted"
  severity: major
  test: 2
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""

- truth: "Financial values display with 2 decimal places maximum"
  status: failed
  reason: "User reported: too many floating numbers. two ist enough. currenctly the price is 4 digits"
  severity: minor
  test: 3
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""

- truth: "Depot page layout works well at desktop widths"
  status: failed
  reason: "User reported: dektop is still too narrow"
  severity: minor
  test: 6
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""

- truth: "Bulk transaction dialog is usable with adequate size"
  status: failed
  reason: "User reported: bulk transaction is basically unusable, because popup is too small"
  severity: major
  test: 7
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""
