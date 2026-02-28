# Phase 12: Portfolio Dashboard - Context

**Gathered:** 2026-02-28
**Status:** Ready for planning

<domain>
## Phase Boundary

A single "morning check" dashboard screen showing aggregate portfolio totals, an allocation chart, and per-depot cards with market value sparklines. All data drawn from owned depots only (not shared depots belonging to others). Creating new analytics, filtering, or drill-down views are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Portfolio summary section
- KPI cards row at the top of the dashboard (same pattern as depot page DepotKpiCards)
- Show three metrics: Total market value, Total P&L (absolute in currency), Total P&L %
- P&L is calculated relative to total invested capital across all owned depots
- Skeleton placeholders while data is loading; empty state if user has no depots
- When user has depots in multiple currencies, show a separate KPI cards row per currency group (e.g., "EUR Portfolio" row + "USD Portfolio" row)

### Multi-currency handling
- Each depot has a single base currency; stocks denominated in foreign currencies are converted to the depot's base currency using the `fxRate` stored on each transaction
- Dashboard aggregates totals only within the same currency — EUR depots sum together, USD depots sum together; no cross-currency aggregation
- Grand total is never shown across currencies — separate rows per currency group only

### Allocation chart
- Claude's Discretion: donut vs horizontal bar — choose based on typical depot count (likely 2-5 depots per user)
- Labels show: depot name + percentage (e.g., "Main Depot 62%")
- Percentage is share of total market value within the same currency group
- For multi-currency portfolios: one chart per currency group (EUR depots allocation + USD depots allocation shown separately)

### Depot card upgrades
- Add to each depot card: current market value, P&L %, and 30-day market value sparkline
- Sparkline positioned at the bottom of the card, full width
- Sparkline style matches PriceSparkline: green if trend up, red if trend down, no axes
- Empty depot cards (no transactions): show "—" dash for market value and P&L %; hide sparkline area

### Claude's Discretion
- Donut vs horizontal bar chart choice
- Exact layout arrangement of the summary, chart, and depot card grid sections
- Whether allocation chart and KPI section appear side-by-side or stacked on desktop
- Dashboard page data fetching strategy (RSC vs client-side)

</decisions>

<specifics>
## Specific Ideas

- User confirmed: stocks within a depot ARE converted to depot currency using fxRate from transaction — this is the expected behavior
- "Morning check" feel — totals + allocation + sparklines visible at a glance without drilling into individual depots

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `DepotKpiCards` component (`src/components/depot-kpi-cards.tsx`): Computes and renders market value, P&L, CAGR from ChartPoints — adaptable for portfolio-level aggregation
- `PriceSparkline` component (`src/components/price-sparkline.tsx`): Green/red line sparkline using recharts — reuse for market value sparkline with a `marketValue` data key
- `DepotCard` component (`src/components/depot-card.tsx`): Existing card layout to extend with market value + P&L % + sparkline
- `computePerformanceTimeline()` in `src/lib/performance.ts`: Per-depot ChartPoints computation — call once per depot to get market value history
- `recharts` + `src/components/ui/chart.tsx`: Already in use for charts; PieChart available for donut

### Established Patterns
- KPI cards pattern: `DepotKpiCards` renders 4 metric cards using shadcn `Card` — replicate at portfolio level
- Sparkline pattern: `PriceSparkline` uses `ResponsiveContainer` + `LineChart` — same approach for market value sparkline
- Skeleton loading: `Skeleton` component exists in `src/components/ui/skeleton.tsx`

### Integration Points
- `src/app/(app)/dashboard/page.tsx`: The existing RSC dashboard page — this is where portfolio totals, allocation chart, and upgraded depot cards render
- Auth pattern: dashboard page already gates on session, queries `prisma.depot.findMany` with `ownerId: session.user.id` — owned-only filter already in place

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 12-portfolio-dashboard*
*Context gathered: 2026-02-28*
