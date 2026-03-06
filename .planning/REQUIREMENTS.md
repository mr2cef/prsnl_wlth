# Requirements: Depot Manager

**Defined:** 2026-02-28
**Core Value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## v2.1 Requirements

Requirements for milestone v2.1 Analytics & Polish. Each maps to roadmap phases.

### Returns & Dividends

- [x] **RETN-01**: Holdings P&L includes dividend income in total return calculation (capital gain + dividends received)
- [x] **RETN-02**: Holdings table and depot KPI cards display total return % alongside unrealised P&L %

### Multicurrency

- [x] **FX-01**: Each holding's current market value is converted to the depot's base currency using live FX rates
- [x] **FX-02**: Portfolio dashboard shows unified totals per depot base currency (across holdings with different stock currencies)
- [x] **FX-03**: FX rates cached in FxRateCache model with same TTL as stock quotes; fetched via Yahoo Finance FX pairs

### Performance Graph

- [x] **PERF-01**: Y-axis scales dynamically to the data range (no fixed 0 baseline)
- [x] **PERF-02**: Gray area shows idle cash balance over time (cash from CASH_IN/OUT, DIVIDEND, BUY/SELL)
- [x] **PERF-03**: Market value line includes cash balance (total depot value, not just stock holdings)

### Stock Analysis

- [x] **STCK-01**: Stock analysis page per ticker shows 1-year historical price chart from PriceCache data
- [x] **STCK-02**: Fundamentals card displays all cached KPIs (P/E, P/B, D/E, EV/EBITDA, Div Yield, EPS, Revenue, FCF, Market Cap)
- [x] **STCK-03**: DCF calculator accessible from stock analysis page (existing functionality relocated or linked)
- [x] **STCK-04**: Company description and sector/industry from Yahoo Finance assetProfile

### Display & Polish

- [x] **PLSH-01**: Compact number notation (k/M suffixes) for all displayed financial numbers
- [x] **PLSH-02**: Thousand separators shown in number input fields for readability
- [x] **PLSH-03**: Bulk entry dialog uses wider layout on desktop (sm:max-w-4xl); bulk buttons hidden on mobile
- [x] **PLSH-04**: Shared/public depots visually distinguished (badge, border, or background tint)

### Housekeeping

- [x] **HSKP-01**: Dead code deleted (src/components/watchlist-actions.tsx)
- [x] **HSKP-02**: Database migration step added to initial setup documentation

## v2.0 Requirements (Complete)

<details>
<summary>All 21 requirements shipped 2026-02-28</summary>

### Navigation & Layout

- [x] **NAV-01**: User sees only one navigation mechanism on mobile (hamburger menu); bottom tab bar is removed
- [x] **NAV-02**: Holdings and watchlist rows link directly to `/dcf/[ticker]` for that stock
- [x] **NAV-03**: All financial numbers use tabular-nums spacing; KPI card values use large typography (text-2xl+)
- [x] **NAV-04**: Mobile top bar uses frosted glass effect (`backdrop-blur`) with contextual page title
- [x] **NAV-05**: Active nav item uses left border accent instead of background highlight

### Dashboard

- [x] **DASH-01**: Dashboard shows total portfolio value and total P&L (absolute + %) across all owned depots
- [x] **DASH-02**: Dashboard shows allocation chart (donut or bar) showing % per depot
- [x] **DASH-03**: Each depot card on dashboard shows 30-day market value sparkline
- [x] **DASH-04**: Multi-currency portfolios display separate totals per currency (no FX conversion)

### Transactions

- [x] **TXN-01**: User can edit an existing transaction via dialog pre-filled with current values
- [x] **TXN-02**: User can delete a transaction with confirmation dialog
- [x] **TXN-03**: Quick-add repeat mode keeps form open pre-filled after each submission
- [x] **TXN-04**: Multi-row spreadsheet form allows batch entry of multiple transactions at once
- [x] **TXN-05**: User can export all transactions for a depot as CSV file
- [x] **TXN-06**: User can import transactions from CSV with preview, per-row validation, and duplicate detection

### Display Enhancements

- [x] **DISP-01**: Holdings table rows show 30-day price sparkline per ticker
- [x] **DISP-02**: Watchlist table rows show 30-day price sparkline per ticker
- [x] **DISP-03**: DCF page shows 5x5 sensitivity table (discount rate x terminal growth rate matrix)

### Analytics

- [x] **ANLX-01**: Watchlist shows "In Depot" badge for stocks user already owns in any depot
- [x] **ANLX-02**: Dividend calendar displays native currency per dividend row (no FX conversion)

### Bug Fixes

- [x] **FIX-01**: Valuation data loads correctly for newly added stocks without requiring page refresh

</details>

## Future Requirements

Deferred beyond v2.1. Tracked but not in current roadmap.

### Advanced Import

- **IMP-01**: Column mapping wizard for CSV import (drag-and-drop field mapping)
- **IMP-02**: Broker OAuth/API integration for automatic transaction import

### Historical Analytics

- **HIST-01**: Historical P&L per position over time (daily snapshots per ticker)
- **HIST-02**: Historical KPI charts (P/E over time)

## Out of Scope

| Feature | Reason |
|---------|--------|
| FX conversion of dividend history | Applying today's rate to past dividends is misleading; show native currency |
| Column mapping wizard for CSV | Overkill for small user group; fixed documented format |
| Broker OAuth integration | Security surface and maintenance burden; CSV covers bulk load |
| Real-time price streaming | Wrong cadence for value investors; 15-min intraday + 24h TTL is correct |
| Treemap/bubble chart visualization | Hard to read in dark mode; donut/bar chart is cleaner |
| Historical P&L per position | High storage volume; depot-level performance graph covers the need |
| Push notifications for dividend dates | No push delivery mechanism in self-hosted stack |
| Time-weighted return (TWR) | Overkill for personal tracker; simple total return answers the question |
| Dividend reinvestment (DRIP) tracking | Users can log a BUY; no need for special mode |
| Benchmark comparison | TWR/MWR mismatch without normalization produces misleading comparisons |
| Historical KPI charts (P/E over time) | Requires daily fundamentals snapshots; not worth the infrastructure |
| Multiple DCF models per ticker | 5x5 sensitivity table already covers scenario range |
| Historical KPI charts (P/E over time) | Requires daily fundamentals snapshots; not worth the infrastructure |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| NAV-01 | Phase 10 | Complete |
| NAV-02 | Phase 10 | Complete |
| NAV-03 | Phase 10 | Complete |
| NAV-04 | Phase 10 | Complete |
| NAV-05 | Phase 10 | Complete |
| TXN-01 | Phase 10 | Complete |
| TXN-02 | Phase 10 | Complete |
| TXN-03 | Phase 10 | Complete |
| ANLX-01 | Phase 10 | Complete |
| ANLX-02 | Phase 10 | Complete |
| FIX-01 | Phase 10 | Complete |
| DISP-01 | Phase 11 | Complete |
| DISP-02 | Phase 11 | Complete |
| DISP-03 | Phase 11 | Complete |
| DASH-01 | Phase 12 | Complete |
| DASH-02 | Phase 12 | Complete |
| DASH-03 | Phase 12 | Complete |
| DASH-04 | Phase 12 | Complete |
| TXN-04 | Phase 13 | Complete |
| TXN-05 | Phase 13 | Complete |
| TXN-06 | Phase 13 | Complete |
| RETN-01 | Phase 15 | Complete |
| RETN-02 | Phase 15 | Complete |
| PLSH-01 | Phase 15 | Complete |
| PLSH-02 | Phase 15 | Complete |
| PLSH-03 | Phase 15 | Complete |
| PLSH-04 | Phase 15 | Complete |
| HSKP-01 | Phase 15 | Complete |
| HSKP-02 | Phase 15 | Complete |
| PERF-01 | Phase 16 | Complete |
| PERF-02 | Phase 16 | Complete |
| PERF-03 | Phase 16 | Complete |
| FX-01 | Phase 17 | Complete |
| FX-02 | Phase 17 | Complete |
| FX-03 | Phase 17 | Complete |
| STCK-01 | Phase 18 | Complete |
| STCK-02 | Phase 18 | Complete |
| STCK-03 | Phase 18 | Complete |
| STCK-04 | Phase 18 | Complete |

**Coverage:**
- v2.1 requirements: 18 total
- Mapped to phases: 18
- Unmapped: 0

---
*Requirements defined: 2026-02-28*
*Last updated: 2026-03-01 — v2.1 roadmap created; all 18 requirements mapped to phases 15–18*
