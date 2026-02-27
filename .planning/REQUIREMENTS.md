# Requirements: Depot Manager

**Defined:** 2026-02-25
**Core Value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## v1.1 Requirements

Requirements for the Analytics milestone. Each maps to roadmap phases.

### KPIs

- [x] **KPI-01**: User can see P/E, P/B, Dividend Yield, Debt/Equity, and EV/EBITDA per holding row, showing N/A (never 0) when data is unavailable

### Watchlist

- [x] **WTCH-01**: User can add and remove stocks from their personal watchlist via live ticker search
- [x] **WTCH-02**: User can create tags and assign multiple tags to watchlist entries
- [x] **WTCH-03**: User can filter their watchlist by one or more tags
- [x] **WTCH-04**: User can see current price, P/E, and Dividend Yield for each watchlist entry

### DCF

- [x] **DCF-01**: User can open a DCF calculator for any stock, pre-populated with fundamentals data from the cache
- [x] **DCF-02**: User can adjust DCF inputs (growth rates, discount rate, projection years) and save overrides per (user, ticker)
- [x] **DCF-03**: User can see intrinsic value and margin of safety, with "From API vs Your value" dual display

### Performance Graph

- [x] **PERF-01**: User can see a performance graph for each depot showing invested capital vs. current market value over time
- [x] **PERF-02**: Performance graph shows a "History accumulating from today" placeholder on depots with no snapshot data yet

### Dividend Calendar

- [x] **DIVS-01**: User can see a dividend calendar showing upcoming ex-dates and estimated payouts for their current holdings
- [x] **DIVS-02**: Dividend calendar entries are omitted gracefully for tickers with no calendar data

## v1.2 Requirements

Deferred to future release.

### Analytics Enhancements

- **DCF-04**: User can see a DCF sensitivity table (±growth and discount rates) after the base DCF validates
- **PERF-03**: User can select time range for performance graph (1M / 3M / 6M / 1Y / All)
- **WTCH-05**: Watchlist entry shows "In Depot" indicator when the stock is held in any of the user's depots
- **DIVS-03**: Dividend calendar shows multi-currency payout amounts (native currency per ticker)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Benchmark comparison in performance graph | TWR calculation complexity; not a value-investing primary concern |
| Historical KPI charts (P/E over time) | Requires daily fundamentals history — not available on free tier |
| Real-time KPI recalculation | Daily cache cadence is correct for value investing; real-time adds noise |
| Multiple DCF models per ticker (bull/bear/base) | Two-stage growth already encodes deceleration; multiple models add UI complexity without clarity |
| Push notifications for dividend dates | No push delivery mechanism in self-hosted context |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| KPI-01 | Phase 4 | Complete |
| WTCH-01 | Phase 5 | Complete |
| WTCH-02 | Phase 5 | Complete |
| WTCH-03 | Phase 5 | Complete |
| WTCH-04 | Phase 5 | Complete |
| DCF-01 | Phase 6 | Complete |
| DCF-02 | Phase 6 | Complete |
| DCF-03 | Phase 6 | Complete |
| PERF-01 | Phase 7 | Complete |
| PERF-02 | Phase 7 | Complete |
| DIVS-01 | Phase 8 | Complete |
| DIVS-02 | Phase 8 | Complete |

**Coverage:**
- v1.1 requirements: 12 total
- Mapped to phases: 12
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-25*
*Last updated: 2026-02-25 after v1.1 roadmap creation*
