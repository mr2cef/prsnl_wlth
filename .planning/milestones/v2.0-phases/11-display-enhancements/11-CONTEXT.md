# Phase 11: Display Enhancements - Context

**Gathered:** 2026-02-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Add 30-day price sparklines to holdings and watchlist table rows, and a DCF sensitivity table to the DCF page — using price data already stored in PriceCache. No new schema or external API calls required. Also: apply tabular-nums formatting and thousand separators to DCF calculator numbers.

</domain>

<decisions>
## Implementation Decisions

### Sensitivity table — cell content
- Each cell shows **both**: intrinsic value (e.g. €142.50) and margin of safety % below it (e.g. +18%)
- Two-line cell: intrinsic value on top, margin of safety on bottom in smaller muted text

### Sensitivity table — color coding
- Green if intrinsic value > current price (stock is undervalued at this scenario)
- Red if intrinsic value ≤ current price (stock is overvalued at this scenario)
- Simple binary threshold — the current market price is the dividing line

### Sensitivity table — axis ranges
- Centered on user's saved discount rate and terminal growth rate values, ±2 steps at 1% per step
- Discount rate axis: saved ±2% (e.g. if saved = 10%: shows 8%, 9%, 10%, 11%, 12%)
- Growth rate axis: saved ±2% (e.g. if saved = 3%: shows 1%, 2%, 3%, 4%, 5%)
- If user has no saved values, use sensible defaults (discount: 8–12%, growth: 1–5%)
- Layout: discount rate as columns, terminal growth rate as rows (or vice versa — Claude's discretion)

### Sparkline empty state
- When a ticker has no 30-day price history in PriceCache: show a grey dash (—)
- Consistent with the existing N/A/dash pattern used throughout the app for missing data

### Sensitivity table empty state
- Hide the table entirely if required DCF inputs are missing (null FCF or key fields)
- Show a brief note: "Sensitivity table requires FCF data." — no broken cells

### DCF calculator number formatting
- Apply `tabular-nums` (font-variant-numeric: tabular-nums) to all numeric values in the DCF calculator
- Add thousand separators to large numbers (FCF, shares outstanding, computed intrinsic value)

### Claude's Discretion
- Sparkline column width and exact visual styling (line vs thin area, stroke width)
- Whether sparkline column appears on mobile or is hidden at narrow viewports (table already has many columns)
- Exact placement of sparkline column within the holdings and watchlist tables
- Step size fallback behavior if ±2 steps would produce negative growth rates (clamp to 0%)

</decisions>

<specifics>
## Specific Ideas

- DCF numbers should use tabular (monospace) numerals and thousand separators — the user specifically called this out as a polish item

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `recharts` v2.15.4 already installed — `LineChart`, `AreaChart`, `ResponsiveContainer` available for sparklines
- `DepotPerformanceChart` (src/components/depot-performance-chart.tsx) — existing Recharts usage pattern to follow for chart rendering
- `formatKpi` (src/lib/format-kpi.ts) — existing N/A handling pattern; sparkline empty state should follow same pattern
- `Skeleton` from shadcn/ui — used for loading states in HoldingsTable and WatchlistTable

### Established Patterns
- `PriceCache` table `{ticker, date, close, currency}` — 30-day history queryable with `WHERE date >= NOW() - 30 days ORDER BY date ASC`
- Holdings table and watchlist table are already wide; sparkline column should be compact (small fixed width)
- Holdings table is a server-passed prop from RSC (src/app/(app)/depots/[id]/page.tsx) — sparkline data can be batch-fetched at RSC level alongside holdings, or lazy-loaded client-side per row
- DCF page (src/app/(app)/dcf/[ticker]/page.tsx) passes props to `DcfCalculator` — sensitivity table logic belongs inside `DcfCalculator` component (src/components/dcf-calculator.tsx) since it has access to all the DCF inputs
- Existing tabular-nums usage in holdings and transaction history tables — add same class to DCF calculator numbers

### Integration Points
- Sparklines in holdings: `HoldingRow` type (src/components/holdings-table.tsx) needs sparkline data added, or sparklines fetched client-side separately
- Sparklines in watchlist: `WatchlistRow` type (src/components/watchlist-table.tsx) needs same treatment
- Sensitivity table: lives inside `DcfCalculator` component — has access to `discountRate`, `terminalGrowthRate`, `currentPrice`, and the DCF computation function

</code_context>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope

</deferred>

---

*Phase: 11-display-enhancements*
*Context gathered: 2026-02-28*
