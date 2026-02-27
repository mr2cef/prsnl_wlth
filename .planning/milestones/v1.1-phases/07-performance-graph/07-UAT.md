---
status: complete
phase: 07-performance-graph
source: 07-01-SUMMARY.md, 07-02-SUMMARY.md
started: 2026-02-27T19:30:00Z
updated: 2026-02-27T20:00:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Performance API Route
expected: Navigate to a depot with transactions. The GET /api/depots/{id}/performance endpoint returns a JSON array of { date, investedCapital, marketValue } objects in chronological order.
result: pass

### 2. Performance Chart Renders
expected: On a depot page with transactions, a dual-series chart appears below the header. You should see a subtle filled area for invested capital and a bold line for market value, both plotted over time.
result: pass

### 3. Color-Coded Gap Fill
expected: The area between invested capital and market value is filled with color — green if the depot is in overall gain (market value > invested), red if in loss.
result: issue
reported: "ja aber schwer erkennbar"
severity: cosmetic

### 4. Chart Tooltip
expected: Hover over any point on the chart. A tooltip appears showing: date, invested capital, market value, absolute gain/loss, and percentage gain/loss.
result: pass

### 5. KPI Cards Above Chart
expected: Above the chart, 5 KPI score cards are displayed: Total Invested, Market Value, Gain/Loss, Total Return %, and CAGR. Gain/loss values appear green when positive, red when negative.
result: pass

### 6. Time Range Presets
expected: Preset buttons (1M, 3M, 6M, 1Y, All) appear near the chart. Clicking a preset filters the chart to that time range. The KPI cards update to reflect the visible range. "All" is the default.
result: pass

### 7. Brush Scrubber
expected: A brush/scrubber bar appears below the chart. Dragging it selects a custom date range. The chart zooms to the selected range and KPI cards update accordingly. Selecting via brush clears any active preset button.
result: issue
reported: "der zoom bar unter der grafik ist mist — ich kann nicht zoomen"
severity: major

### 8. Empty State — No Transactions
expected: Navigate to a depot with no transactions. Instead of a chart, you see a placeholder message like "History starts accumulating from today" — no broken or empty chart.
result: pass

### 9. Loading State
expected: When the performance chart data is loading (e.g., on initial page load), a loading skeleton or spinner appears in the chart area before data renders.
result: pass

## Summary

total: 9
passed: 7
issues: 2
pending: 0
skipped: 0

## Gaps

- truth: "Color-coded gap fill between invested capital and market value is clearly visible"
  status: failed
  reason: "User reported: ja aber schwer erkennbar"
  severity: cosmetic
  test: 3
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""
- truth: "Brush scrubber below chart allows dragging to select custom date range and zooms chart"
  status: failed
  reason: "User reported: der zoom bar unter der grafik ist mist — ich kann nicht zoomen"
  severity: major
  test: 7
  root_cause: ""
  artifacts: []
  missing: []
  debug_session: ""
