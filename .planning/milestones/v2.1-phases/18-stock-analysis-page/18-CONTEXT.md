# Phase 18: Stock Analysis Page - Context

**Gathered:** 2026-03-01
**Status:** Ready for planning

<domain>
## Phase Boundary

A per-ticker stock analysis page at `/stocks/[ticker]` showing a price chart, company description, fundamentals, and the embedded DCF calculator. Accessible for any ticker (not just owned/watched). Replaces /dcf as the primary per-ticker destination. Navigation updated so all ticker links point here.

</domain>

<decisions>
## Implementation Decisions

### Page layout and sections
- Single scroll page — all sections stacked vertically, no tabs
- Page header: ticker + company name + current price + daily change (absolute + percentage) with green/red coloring
- Section order: Price chart → Company info → Fundamentals → DCF calculator
- DCF calculator embedded inline as a full section (reuse existing `dcf-calculator` component), not linked out
- Ticker search input in the page header — Yahoo Finance live search (same pattern as existing DCF search) — allows jumping to another ticker without navigating away
- Loading skeletons for cold loads (first-time ticker visit) — render page structure immediately with skeleton placeholders

### Position and watchlist context
- If user owns this stock, show a "Your Position" card: aggregated across all depots (total quantity, weighted avg cost, total market value, P&L)
- Watchlist badge with add/remove toggle — shows "Watching" if on watchlist, click to toggle
- "Buy" button — opens existing transaction dialog/form pre-filled with ticker and current price; depot selection if user has multiple depots (Claude's discretion on exact UX)

### Price chart
- Time range selectors: 1M, 3M, 6M, 1Y, 5Y, 10Y, Total
- On-demand backfill from Yahoo Finance when selected range has missing PriceCache data — cache it for next time
- Crosshair + tooltip on hover (vertical line follows cursor, tooltip shows date + price + volume)
- Volume bars displayed below the price line
- Range change summary in chart header area: "+$23.40 (+14.7%)" relative to start of selected range, green/red colored
- Chart type and default range: Claude's discretion

### Fundamentals display
- All 9 cached KPIs: P/E, P/B, D/E, EV/EBITDA, Dividend Yield, EPS, Revenue, FCF, Market Cap
- Raw numbers only — no color coding or quality indicators
- Missing KPI values display as dash (—), not hidden
- Subtle "Updated X ago" timestamp near section header (from FundamentalsCache.fetchedAt)
- KPI layout style (grid, table, etc.): Claude's discretion

### Company info section
- Company description from Yahoo Finance assetProfile
- Sector and industry displayed (already in Stock model)

### Navigation and routing
- All ticker links in holdings table and watchlist table redirect to /stocks/[ticker] (replacing current /dcf/[ticker] links)
- /dcf/[ticker] route redirects to /stocks/[ticker] — one canonical URL per ticker
- New "Stocks" sidebar entry added to main navigation
- "Stocks" sidebar lands on repurposed /dcf search page, moved to /stocks — search for any ticker to open its analysis page
- /dcf search route redirected to /stocks

### Claude's Discretion
- Chart type (line vs area) and default time range
- KPI layout style (grid of cards vs table)
- Exact depot selector UX for the Buy button (dropdown vs dialog)
- Loading skeleton design
- Company description truncation/expansion
- Page responsive layout at different screen widths

</decisions>

<specifics>
## Specific Ideas

- Reuse the existing `dcf-calculator.tsx` client component for the DCF section — it already handles overrides, sensitivity table, and auto-save
- The existing DCF search page at /dcf/page.tsx has a Yahoo Finance ticker search that can be reused for the /stocks landing and the in-page ticker search
- PriceCache already stores historical data with currency — the chart just needs to query it by date range
- Position card should aggregate holdings across depots using the same data already computed for the holdings table (ticker, quantity, avgCost from transactions)

</specifics>

<deferred>
## Deferred Ideas

- News feed on the stock analysis page — future phase
- Analyst ratings / price targets — future phase
- Earnings calendar / upcoming events — future phase
- Peer comparison (compare KPIs to sector average) — future phase

</deferred>

---

*Phase: 18-stock-analysis-page*
*Context gathered: 2026-03-01*
