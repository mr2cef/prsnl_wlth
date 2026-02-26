# Phase 7: Performance Graph - Context

**Gathered:** 2026-02-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Each depot shows a historical chart of invested capital versus current market value, computed on-demand from transaction history + historical prices. No snapshot table or nightly job — the chart is a derived view of existing data. Includes KPI score cards summarizing return metrics. Time range presets with brush selection for custom ranges.

</domain>

<decisions>
## Implementation Decisions

### Chart presentation
- Area + line combo: invested capital as subtle filled area, market value as bold line on top
- Color-coded gap fill: green when market value > invested, red when below — instantly shows profit/loss periods
- Full-detail tooltip on hover: date, invested capital, market value, absolute gain/loss, and percentage gain/loss

### KPI score cards
- Positioned above the chart as a row of cards
- Return-focused metrics: total return %, annualized return (CAGR), total invested, current market value, absolute gain/loss — as many KPIs as can fit
- KPIs update when time range changes (follow the selected range, not always all-time)
- Green/red color coding on gain/loss values (green positive, red negative)
- Mobile layout: Claude's discretion (2-column grid or horizontal scroll based on existing patterns)

### Data strategy
- No snapshot table or nightly job — compute on-demand from transactions + historical prices
- Replay transaction history to build a daily timeline of invested capital and market value
- Use PriceCache + yahoo-finance2 fallback for historical prices
- Skip days where no price data is available (chart gaps, not errors)
- Score cards compute from today's data (current holdings + current prices)

### Time range & interaction
- Time range preset buttons: 1M, 3M, 6M, 1Y, All
- Default view: All time (full history)
- Brush/scrubber below the chart for custom date range selection
- Presets + brush — both available

### Claude's Discretion
- Mobile score card layout pattern
- Loading skeleton design
- Exact chart colors, spacing, typography within the design system
- Brush/scrubber implementation details
- How to handle sparse early data in the chart

</decisions>

<specifics>
## Specific Ideas

- Score cards should feel like a dashboard summary row — prominent but not overwhelming the chart
- The gap fill (green/red) between invested and market value is a key visual — should be immediately clear whether the depot is in profit or loss
- PERF-03 (time range filtering) was originally v1.2, but user wants preset buttons included in this phase

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 07-performance-graph*
*Context gathered: 2026-02-26*
