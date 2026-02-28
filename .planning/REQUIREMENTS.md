# Requirements: Depot Manager

**Defined:** 2026-02-28
**Core Value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## v2.0 Requirements

Requirements for milestone v2.0 User Experience. Each maps to roadmap phases.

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

## Future Requirements

Deferred beyond v2.0. Tracked but not in current roadmap.

### FX Conversion

- **FX-01**: Convert foreign dividends to depot base currency using live FX rates
- **FX-02**: Cross-currency portfolio totals with FX conversion

### Advanced Import

- **IMP-01**: Column mapping wizard for CSV import (drag-and-drop field mapping)
- **IMP-02**: Broker OAuth/API integration for automatic transaction import

### Historical Analytics

- **HIST-01**: Historical P&L per position over time (daily snapshots per ticker)
- **HIST-02**: Historical KPI charts (P/E over time)

## Out of Scope

| Feature | Reason |
|---------|--------|
| FX conversion of dividends | No reliable free FX source; show native currency instead |
| Column mapping wizard for CSV | Overkill for small user group; fixed documented format |
| Broker OAuth integration | Security surface and maintenance burden; CSV covers bulk load |
| Real-time price refresh | Wrong cadence for value investors; 24h TTL cache is correct |
| Treemap/bubble chart visualization | Hard to read in dark mode; donut/bar chart is cleaner |
| Historical P&L per position | High storage volume; depot-level performance graph covers the need |
| Push notifications for dividend dates | No push delivery mechanism in self-hosted stack |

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

**Coverage:**
- v2.0 requirements: 21 total
- Mapped to phases: 21
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-28*
*Last updated: 2026-02-28 — TXN-04/05/06 marked Complete; Phase 14 cleanup added to roadmap*
