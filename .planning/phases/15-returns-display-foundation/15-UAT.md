---
status: diagnosed
phase: 15-returns-display-foundation
source: 15-04-SUMMARY.md, 15-05-SUMMARY.md, 15-06-SUMMARY.md
started: 2026-03-01T20:00:00Z
updated: 2026-03-01T20:30:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Holdings Table Price Decimals (re-test)
expected: Open a depot with holdings. The Avg Cost and Current Price columns show exactly 2 decimal places (e.g. 123.45), not 4.
result: pass

### 2. Bulk Transaction Dialog Size (re-test)
expected: Open the bulk transaction dialog on desktop. It should be wide enough to display all columns of the grid layout comfortably — no cramped or overlapping fields.
result: issue
reported: "bulk entry is still too small"
severity: major

### 3. Depot Page Max Width (re-test)
expected: On a wide desktop screen, the depot page content should be constrained to a readable width (not stretching edge-to-edge). Buttons should have comfortable spacing.
result: pass

### 4. Performance Chart Total Return Line
expected: Open a depot that has received dividend income. The performance chart should show a dashed "Total Return" line above the solid market value line. The tooltip should show a "Dividends" row and "Total Return" gain/loss.
result: pass

### 5. KPI Cards Include Dividends
expected: On a depot with dividend income, the KPI cards (Gain/Loss, Total Return %) should include dividend income — values should be higher than just capital gains alone.
result: pass

## Summary

total: 5
passed: 4
issues: 1
pending: 0
skipped: 0

## Gaps

- truth: "Bulk transaction dialog is wide enough to display all grid columns comfortably"
  status: failed
  reason: "User reported: bulk entry is still too small"
  severity: major
  test: 2
  root_cause: "dialog.tsx max-w-[calc(100%-2rem)] caps all dialogs at viewport-minus-32px across ALL breakpoints, preventing sm:max-w-5xl from taking effect"
  artifacts:
    - path: "src/components/ui/dialog.tsx"
      issue: "Line 64 max-w-[calc(100%-2rem)] overrides consumer max-width at all breakpoints"
    - path: "src/components/bulk-transaction-form.tsx"
      issue: "Line 176 sm:max-w-5xl is correct but ineffective due to dialog's calc() constraint"
  missing:
    - "Add sm:max-w-none to dialog.tsx to release the calc() constraint at sm+ breakpoints, allowing consumer classes like sm:max-w-5xl to take effect"

## User Feedback (New Requirements)

User wants to redesign the chart and KPI approach for next milestone:
- Chart should show both: (1) cash + dividend + market value (total portfolio value), and (2) stock performance for selected time range
- Holdings list should also show per-stock performance
- KPI cards should reflect the same dual-view approach
- This is a requirement change, not a bug — should feed into next phase/milestone planning
