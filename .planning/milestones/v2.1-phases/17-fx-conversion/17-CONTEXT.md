# Phase 17: FX Conversion - Context

**Gathered:** 2026-03-01
**Status:** Ready for planning

<domain>
## Phase Boundary

Users with multicurrency depots see all holdings and portfolio totals converted to the depot's base currency, giving a single unified view of what their money is worth. FX rates are fetched from Yahoo Finance FX pair tickers and cached with the same TTL as stock quotes.

</domain>

<decisions>
## Implementation Decisions

### Converted value display
- Dual-currency display: converted value (depot base currency) is primary/prominent, native currency value shown below in smaller muted text
- Only market value and P&L columns get dual-currency treatment — per-share price and avg cost stay in native currency
- When stock currency matches depot base currency, hide the secondary line (no redundant 1:1 display)

### Dashboard consolidation
- Each depot shows a single unified total in its base currency — all holdings converted and summed into one number
- Multiple depots with different base currencies remain grouped by their base currency (no cross-currency grand total)
- Performance chart stays in native currencies — only current KPI totals and holdings table get FX conversion (no historical FX conversion)
- Donut chart (portfolio allocation) uses FX-converted values so slices reflect true allocation weight in depot base currency

### P&L and FX gains
- Simple conversion at today's FX rate — no separation of stock gain vs FX gain
- P&L percentage calculated in native currency (reflects pure stock performance), then absolute P&L amount is converted for display
- Dividends received in foreign currency are converted to depot base currency when shown in P&L totals
- Cash balance always shown in depot base currency (uses transaction fxRate already stored)

### FX rate transparency
- Tooltip on converted values showing the applied rate (e.g. "1 USD = 0.92 EUR")
- Subtle muted timestamp near holdings header: "FX rates as of 14:30"
- Always show currency symbol/code next to every monetary value — no ambiguity

### FX rate failure handling
- When FX rates can't be fetched: fall back to showing native currency values with a small banner "FX rates unavailable — showing native currencies"
- No stale rate usage — either current or native-only

### Claude's Discretion
- FxRateCache schema design and TTL implementation
- Yahoo Finance FX pair ticker format (e.g. EURUSD=X)
- Exact tooltip and timestamp styling
- How to structure the FX conversion utility functions
- Cache warming strategy

</decisions>

<specifics>
## Specific Ideas

- FX caching should mirror the existing stock quote cache pattern (same TTL, same SWR approach)
- Transaction.fxRate field already exists — cash balance calculation should leverage this for historical transactions
- The existing `exchangeToCurrency()` mapping provides stock native currencies — use this to determine which FX pairs to fetch

</specifics>

<deferred>
## Deferred Ideas

- Historical FX conversion for performance charts (converting each data point at that day's rate) — future enhancement
- Cross-currency grand total (portfolio-level currency with all depots converted) — future phase
- FX gain/loss breakdown as separate P&L line item — future enhancement

</deferred>

---

*Phase: 17-fx-conversion*
*Context gathered: 2026-03-01*
