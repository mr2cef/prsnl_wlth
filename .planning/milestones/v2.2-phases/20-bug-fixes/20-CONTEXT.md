# Phase 20: Bug Fixes - Context

**Gathered:** 2026-03-11
**Status:** Ready for planning

<domain>
## Phase Boundary

Three specific code-level defects are corrected so the app behaves as designed. No new features, no refactoring beyond what's needed to fix the bugs.

</domain>

<decisions>
## Implementation Decisions

### FIX-01: Watchlist name display
- Fix the name column in watchlist to show correct company name from API
- Name currently sourced from `e.stock?.name` (Prisma Stock model), populated by yahoo provider (`displayName ?? shortName`)
- Bug is likely stale or missing Stock record — investigate cache population path

### FIX-02: DCF sensitivity table column accumulation
- Changing an input should regenerate exactly 5 columns (2 steps above + center + 2 steps below)
- `sensitivityDiscountRates` and `sensitivityGrowthRates` are computed outside `useMemo` (lines 258-259) while `sensitivityMatrix` is inside — potential render sync issue
- Fix must ensure axis arrays and matrix stay in sync across input changes

### FIX-03: tabular-nums consistency
- Apply `tabular-nums` to all financial figures (currency amounts, percentages, ratios)
- Already present in 11 files — audit for gaps across holdings, watchlist, dashboard, and transaction views
- Strictly financial figures — not counts, dates, or non-numeric displays

### Claude's Discretion
- Exact debugging approach for each bug
- Whether to add integration tests for the fixes
- Order of fixes within the phase

</decisions>

<specifics>
## Specific Ideas

No specific requirements — bugs are well-defined in REQUIREMENTS.md (FIX-01, FIX-02, FIX-03) with clear success criteria.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/components/watchlist-table.tsx`: WatchlistRow interface with `name: string | null`
- `src/components/dcf-calculator.tsx`: `generateAxis()` + `sensitivityMatrix` useMemo
- `src/lib/stock/yahoo-provider.ts`: `displayName ?? shortName` name resolution
- `src/lib/format.ts`: Shared formatCurrency/formatNumber utilities

### Established Patterns
- `tabular-nums` applied as Tailwind class on `<TableCell>` / `<p>` elements containing numbers
- SWR-style caching via `getCachedQuoteSWR` for stock data
- Prisma Stock model stores cached name from Yahoo Finance

### Integration Points
- Watchlist page (`src/app/(app)/watchlist/page.tsx`) — queries Stock model for name
- DCF calculator rendered on stock analysis page (`src/app/(app)/stocks/[ticker]/page.tsx`)
- Financial displays across: holdings-table, watchlist-table, depot-kpi-cards, portfolio-kpi-cards, transaction-history, stock-position-card, stock-fundamentals-card

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 20-bug-fixes*
*Context gathered: 2026-03-11*
