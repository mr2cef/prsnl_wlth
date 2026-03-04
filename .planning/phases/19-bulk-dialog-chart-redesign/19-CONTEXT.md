# Phase 19: Bulk Dialog & Chart Redesign - Context

**Gathered:** 2026-03-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Redesign the bulk transaction entry dialog for responsive usability, and overhaul chart components across the app — adding a dual-view performance chart (stock performance % + total wealth), upgrading the stock price chart with moving averages and cost basis, and unifying visual styling across all charts with a TradingView-inspired dark-mode palette. No new data models, no new pages, no new transaction types.

</domain>

<decisions>
## Implementation Decisions

### Bulk Dialog Layout
- Switch from fixed-pixel grid to **responsive grid** using fr units / minmax — columns reflow on narrower screens
- Keep spreadsheet-style row layout on desktop (not card-per-row)
- On narrow screens, secondary fields (fees, notes) collapse or wrap to a second line; core fields (type, ticker, date, qty, price/amount, currency) stay in single row

### Bulk Dialog Ticker Input
- Replace plain text ticker input with **TickerSearchInput autocomplete** (reuse existing component from single-add form)
- Validates tickers against Yahoo Finance search, prevents typos

### Bulk Dialog Row Defaults
- New rows inherit **date and currency** from the last row (common pattern for same-day batch entry)
- Type, ticker, qty, price, fees, notes start fresh on each new row

### Bulk Dialog Mobile Behavior
- Hide bulk entry button below **md breakpoint** (< 768px) — current sm threshold moves up to md
- Single-add form covers phone and small tablet use cases
- Bulk entry available on larger tablets and desktop only

### Performance Chart — Dual View Toggle
- Single chart area with **toggle buttons** to switch between two views: "Stock Performance" and "Total Wealth"
- **Stock Performance view**: Y-axis shows **percentage change** from period start (0% baseline). Single aggregate portfolio line — not per-stock. Tooltip shows absolute values (market value, gain/loss amount, gain/loss %) on hover
- **Total Wealth view**: Keep current stacked model (invested capital area, cash gray area, stock holdings, total depot value bold line, green/red gap for gain/loss) — but with completely redesigned colors

### Performance Chart — Colors
- Current colors are bad — **deep research required** on modern financial chart color palettes for dark mode
- Target aesthetic: **TradingView-inspired** — clean dark background, subtle grid, professional financial look
- Research must cover: gain/loss colors, area fills, line weights, grid styling, tooltip design

### Performance Chart — Interactions
- **Crosshair cursor** with vertical line following the mouse, tooltip snapping to nearest data point
- No clickable legend toggle — keep legend informational only

### Performance Chart — KPI Sync
- Claude's discretion whether KPI cards below the chart update on hover or stay static

### Stock Price Chart — Visual Upgrade
- Match the performance chart's new color palette, tooltip style, and crosshair behavior (visual consistency)
- Add **50-day and 200-day moving average** overlay lines (when enough data exists for the selected range)
- MA visibility: Claude's discretion (always visible vs togglable)
- Add **cost basis dashed line** showing WACB (weighted average cost basis per share) when the user holds this stock
- Cost basis line is horizontal at the average purchase price — directly comparable to the stock price

### Chart Unification
- Claude's discretion on abstraction level (shared palette + tooltip vs shared base component)
- All charts must use the same color tokens, tooltip styling, and axis formatting
- Keep Recharts — no library switch
- Target consistent TradingView-inspired styling across: depot performance chart, stock price chart, portfolio allocation chart

### Claude's Discretion
- Exact color palette (research-driven, TradingView-inspired dark mode)
- Chart unification abstraction level (shared component vs shared tokens)
- Moving average line visibility default (always vs toggle)
- KPI card sync-to-hover behavior
- Responsive grid exact breakpoints and column sizing
- Crosshair and tooltip implementation details
- Loading/transition animations between chart views

</decisions>

<specifics>
## Specific Ideas

- "The chart colors are ugly a.f." — color redesign is a primary motivator, not a nice-to-have
- TradingView is the visual reference — clean, professional, dark-mode financial charts
- Stock performance view answers: "How are my stock picks doing?" (% change from period start)
- Total wealth view answers: "How much is my whole depot worth?" (stocks + cash including dividends)
- Dividends ARE within cash balance (confirmed from code: DIVIDEND transactions add to both dividendAccumulated and cashBalance)
- Deep research on chart color palettes is explicitly requested — not a quick pick

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `TickerSearchInput` (`src/components/ticker-search-input.tsx`): Autocomplete with Yahoo Finance search — reuse in bulk form rows
- `formatNumber` / `formatCurrency` / `formatPercent` (`src/lib/format.ts`): Formatting utilities for tooltip values
- `computePerformanceTimeline()` (`src/lib/performance.ts`): Already computes stockHoldings, cashBalance, totalDepotValue, investedCapital, dividendAccumulated — all data needed for both views exists
- CSS custom properties `--chart-1` through `--chart-5`: Existing chart color tokens (will be redesigned)

### Established Patterns
- Recharts `ComposedChart` with `Area`, `Line`, `Bar` composition — used in both chart components
- `ResponsiveContainer` wrapping all charts at 100% width
- Custom tooltip components per chart (will be unified)
- Time preset buttons for range selection (both charts have similar patterns)
- `useMemo` for derived chart computations (Y-axis domain, conditional rendering)

### Integration Points
- `depot-performance-section.tsx`: Wraps performance chart with time presets and data fetching — toggle buttons go here
- `depot-performance-chart.tsx`: Chart rendering component — needs dual-view rendering logic
- `stock-price-chart.tsx`: Self-contained with own range selectors — add MA + cost basis overlay
- `portfolio-allocation-chart.tsx`: Donut chart — color unification applies here too
- `src/lib/performance.ts`: May need % change computation added for stock performance view
- Holdings data needed for cost basis line on stock price chart (WACB from holdings table)

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 19-bulk-dialog-chart-redesign*
*Context gathered: 2026-03-04*
