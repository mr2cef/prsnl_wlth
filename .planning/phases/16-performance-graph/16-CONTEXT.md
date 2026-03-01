# Phase 16: Performance Graph - Context

**Gathered:** 2026-03-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Improve the depot performance chart with three capabilities: dynamic Y-axis scaling that zooms to the relevant data range, a visible cash area showing idle cash balance over time, and a market value line that represents true total depot value (stock holdings + cash). This phase modifies the existing `DepotPerformanceChart` component and `computePerformanceTimeline()` function. No new pages or navigation changes.

</domain>

<decisions>
## Implementation Decisions

### Cash Area Visualization
- Cash shown as a **stacked gray area at the bottom** of the chart, with stock holdings stacked on top — the top of the stack = total depot value
- **Solid gray fill** (muted gray, ~30% opacity), no border line — subtle, doesn't compete with main lines
- **All transaction types** affect cash balance: CASH_IN adds, CASH_OUT/BUY reduces, SELL/DIVIDEND add to it
- **Hidden completely** when a depot has zero cash throughout its history — no legend entry, no tooltip row, no area rendered (same pattern as the existing conditional dashed total return line)

### Y-Axis Scaling
- **Data-range with padding** baseline — Y-axis starts near the minimum value in the visible range with ~10% padding below, maximizing visual detail of movements (no fixed 0 baseline)
- **Auto-scale to total depot value** (full stacked height: cash + holdings) — the top of the stack is always visible, padding below the cash area
- **Re-scale on every time preset change** — switching from "All" to "1M" zooms the Y-axis to that month's data range
- **Abbreviated tick labels** — 10K, 150K, 1.2M format for compact display

### Market Value Line Meaning
- **Main bold line = total depot value** (holdings + cash) — this is the top of the stacked area, the number users care about most
- **Invested capital = total money put in** — tracks all CASH_IN minus CASH_OUT, represents "how much money did I put into this depot total"
- **Green/red gap** between invested capital and total depot value shows gain/loss — naturally includes both stock gains and dividend income
- **Remove the dashed Total Return line** — redundant now because the main line already IS total value (holdings + cash), and dividends become cash when received. Cleaner chart.

### Chart Interactions & Tooltip
- **Tooltip shows full breakdown:** Total Depot Value, Stock Holdings, Cash Balance, Invested Capital, Gain/Loss
- **Gain/loss shows both amount and percentage** — e.g. "+12,340 (+8.2%)"
- **Color-coded gain/loss** — green text for gains, red for losses, matching the chart's gain/loss area coloring
- **Time presets unchanged** — keep existing 1M, 3M, 6M, 1Y, All, Custom. New data (cash, dynamic Y-axis) applies within whatever time range is selected.

### Claude's Discretion
- Exact gray opacity and color token for cash area
- Y-axis padding percentage (suggested ~10% but can adjust for visual balance)
- Tooltip layout and spacing
- Loading/transition behavior when switching time presets
- How to handle edge cases (e.g., negative cash balances from data inconsistencies)

</decisions>

<specifics>
## Specific Ideas

- The chart simplifies from the current 3-4 series model to a cleaner stacked model: invested capital (area), cash (gray stacked area), stock holdings (colored stacked area above cash), and total depot value (bold line at top of stack)
- Green/red gap coloring between invested capital and total value preserves the existing gain/loss visualization pattern
- Cash area follows the "hide when irrelevant" pattern already established by the conditional dashed total return line

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 16-performance-graph*
*Context gathered: 2026-03-01*
