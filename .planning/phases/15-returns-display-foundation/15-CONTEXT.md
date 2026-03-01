# Phase 15: Returns & Display Foundation - Context

**Gathered:** 2026-03-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Total return calculation including dividend income, unified number formatting with compact notation (k/M), and low-complexity polish items (bulk dialog sizing, shared/public depot visuals, dead code cleanup, migration docs). This phase builds the formatter utility consumed by all subsequent v2.1 phases.

</domain>

<decisions>
## Implementation Decisions

### Number Formatting
- **Compact threshold at 10,000**: Numbers below 10k show full precision with thousand separators (1,234.56). Numbers at 10k+ use compact notation (12.5k, 1.2M)
- **Locale: en-US** — comma as thousands separator, period as decimal (1,234.56)
- **1 decimal place for compact**: 12.5k not 12.53k or 13k
- **Currency as suffix**: 12.5k€, 1.2M$ — not prefix
- **Currency always shown**: Both full numbers (1,234.56€) and compact (12.5k€) include the currency symbol
- **Input fields**: Show thousand separators for readability when entering numbers
- **Shared utility**: Build `formatNumber()` and `formatCurrency()` in a shared location. Replace all duplicated `formatCurrency`/`formatPercent` functions across depot-card.tsx, depot-kpi-cards.tsx, portfolio-kpi-cards.tsx, etc. Replace all raw `toFixed()` calls. Update `formatKpi` in format-kpi.ts.

### Total Return Display
- **Replace P&L % with Total Return %**: Existing P&L % column in holdings table becomes Total Return % (capital gain + dividends received). No new column — swap in place.
- **Include dividends in absolute P&L too**: Unrealized P&L column becomes total P&L: `(marketValue - totalCost + dividendsReceived)`. Both columns tell the same story.
- **Rename labels to "Total Return"**: Column header says "Total Return" (not "P&L %"). KPI card label says "Total Return" (not "Return %"). Clear signal that dividends are included.
- **KPI cards include dividends**: Depot KPI cards (Gain/Loss, Return %) include dividend income. Consistent with holdings table.
- **Formula**: `totalReturn = (marketValue - totalCost + dividendsReceived) / totalCost × 100`
- **No schema change**: DIVIDEND transactions already exist; sum `price` field where `type === 'DIVIDEND'` and ticker matches.

### Shared/Public Depot Visuals
- Claude's Discretion: Choose appropriate visual treatment (badge, border tint, or background) to distinguish shared/public depots from owned private ones. DepotCard already receives `isPublic` and `isShared` props.

### Bulk Dialog Sizing
- Claude's Discretion: Apply `sm:max-w-4xl` or similar to bulk entry dialog. Hide bulk entry + import CSV buttons on mobile with `hidden sm:flex`. Straightforward responsive fix.

</decisions>

<specifics>
## Specific Ideas

- Currency symbol goes AFTER the number and compact suffix: `12.5k€` not `€12.5k`
- Compact notation should feel clean and scannable — the whole point is reducing visual noise on large numbers

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `formatKpi(value, decimals)` in `src/lib/format-kpi.ts` — current number formatter, needs k/M upgrade
- `Intl.NumberFormat("de-DE", ...)` pattern already used in depot-card.tsx and depot-kpi-cards.tsx — switch to en-US
- `HoldingRow` interface in `src/components/holdings-table.tsx` — needs `totalReturn` and `dividendsReceived` fields
- `DepotCard` component already has `isPublic`, `isShared` props with icon badges (Globe, Lock, Users from lucide-react)
- `Badge` component from shadcn/ui available for visual indicators

### Established Patterns
- `formatCurrency()` / `formatPercent()` duplicated in depot-card.tsx, depot-kpi-cards.tsx, portfolio-kpi-cards.tsx — consolidate into shared util
- `computeHoldings()` in `src/lib/holdings.ts` — ignores DIVIDEND/CASH types; `computeCashBalance()` already sums DIVIDEND transactions
- KPI values flow as serialized strings (Decimal.toFixed) from server → client

### Integration Points
- Holdings table: `HoldingRow` interface + server-side computation in depot page
- Depot KPI cards: `DepotKpiCards` component reads ChartPoint[] — gain/loss calculation inline
- Portfolio dashboard: `portfolio-kpi-cards.tsx` and `portfolio-allocation-chart.tsx`
- Bulk entry: `src/components/depot-page-client.tsx` and `src/components/bulk-transaction-form.tsx`
- Dead code: `src/components/watchlist-actions.tsx` confirmed present — delete

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 15-returns-display-foundation*
*Context gathered: 2026-03-01*
