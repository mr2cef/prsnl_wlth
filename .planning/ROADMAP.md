# Roadmap: Depot Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–3.1.1 (shipped 2026-02-25)
- 📋 **v1.1 Analytics** — Phases 4–8 (planned)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1–3.1.1) — SHIPPED 2026-02-25</summary>

- [x] Phase 1: Foundation — 7/7 plans — completed 2026-02-22
- [x] Phase 01.1: Private depot sharing with invited users — 3/3 plans — completed 2026-02-23
- [x] Phase 01.2: Mobile-first layout and UX redesign — 2/2 plans — completed 2026-02-23
- [x] Phase 2: Stock Data Cache — 3/3 plans — completed 2026-02-23
- [x] Phase 3: Transactions & P&L — 3/3 plans — completed 2026-02-24
- [x] Phase 03.1: Stock ticker search when adding transactions — 3/3 plans — completed 2026-02-25
- [x] Phase 03.1.1: Cash & dividend transactions — 4/4 plans — completed 2026-02-25

See archive: `.planning/milestones/v1.0-ROADMAP.md`

</details>

### 📋 v1.1 Analytics (Planned)

- [ ] **Phase 4: Holdings & KPI Display** — KPI cards per holding (P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA)
- [ ] **Phase 5: DCF Calculator** — Auto-populated intrinsic value calculator, user-adjustable, saved per (user, ticker)
- [ ] **Phase 6: Performance Graph** — Daily depot snapshots, invested capital vs. market value timeseries
- [ ] **Phase 7: Dividend Tracking** — Upcoming dividend calendar from current holdings and API data
- [ ] **Phase 8: Watchlist** — Personal watchlist with multi-tag support, independent from depots

## Phase Details

### Phase 4: Holdings & KPI Display
**Goal**: Users see their depot holdings in a complete dark-mode UI with value investor KPIs displayed per stock
**Depends on**: Phase 2, Phase 3
**Requirements**: KPI-01, KPI-02
**Success Criteria** (what must be TRUE):
  1. Each holding in a depot displays P/E, P/B, Dividend Yield, Debt/Equity, and EV/EBITDA from the cached fundamentals
  2. KPI fields show N/A (not zero, not blank, not an error) when API data is unavailable for that field
  3. The depot holdings page is laid out with dark-mode card components and is usable as the primary daily-use screen
**Plans**: TBD

### Phase 5: DCF Calculator
**Goal**: Users can compute an intrinsic value estimate for any stock using auto-populated inputs from financial data, adjust the assumptions to their own view, and save those overrides
**Depends on**: Phase 2
**Requirements**: DCF-01, DCF-02, DCF-03, DCF-04
**Success Criteria** (what must be TRUE):
  1. Opening the DCF calculator for a stock auto-populates growth rate, discount rate, terminal growth rate, and projection years from cached fundamental data
  2. User can edit any DCF input and see the computed intrinsic value per share update immediately
  3. User's adjusted inputs are saved per (user, ticker) so they persist across sessions
  4. The calculator displays intrinsic value per share alongside current market price, making the valuation gap immediately readable
  5. User can reset inputs to the API-sourced defaults at any time
**Plans**: TBD

### Phase 6: Performance Graph
**Goal**: Each depot shows a historical chart of invested capital versus current market value so users can see whether their portfolio is growing relative to what they put in
**Depends on**: Phase 2, Phase 3
**Requirements**: GRAPH-01
**Success Criteria** (what must be TRUE):
  1. Each depot page shows a chart with two lines: invested capital over time and market value over time
  2. The chart reflects actual historical data accumulated from daily snapshots, not on-demand reconstruction
  3. For new depots with few snapshots, the chart displays an appropriate placeholder rather than an empty or broken chart
**Plans**: TBD

### Phase 7: Dividend Tracking
**Goal**: Users see an upcoming dividend calendar derived from their current holdings and API data
**Depends on**: Phase 2, Phase 3
**Requirements**: DIV-02
**Success Criteria** (what must be TRUE):
  1. The app shows an upcoming dividend calendar listing expected ex-dividend dates and estimated amounts for stocks in the user's depots, sourced from the API cache
  2. Upcoming dividends and already-recorded dividend transactions are visually distinguished (estimated vs. confirmed)
**Plans**: TBD

### Phase 8: Watchlist
**Goal**: Each user has a personal watchlist where they can monitor stocks independently of their depots, organized with multi-tag filtering
**Depends on**: Phase 2
**Requirements**: WATCH-01, WATCH-02, WATCH-03
**Success Criteria** (what must be TRUE):
  1. Each user has exactly one personal watchlist; adding or removing stocks on the watchlist has no effect on any depot
  2. User can add a stock to the watchlist and apply one or more free-form tags to it
  3. User can filter the watchlist by tag to see only tagged stocks
  4. A stock can appear on the watchlist and inside a depot simultaneously with no coupling between the two
**Plans**: TBD

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1. Foundation | v1.0 | 7/7 | Complete | 2026-02-22 |
| 01.1. Private depot sharing | v1.0 | 3/3 | Complete | 2026-02-23 |
| 01.2. Mobile-first layout | v1.0 | 2/2 | Complete | 2026-02-23 |
| 2. Stock Data Cache | v1.0 | 3/3 | Complete | 2026-02-23 |
| 3. Transactions & P&L | v1.0 | 3/3 | Complete | 2026-02-24 |
| 03.1. Ticker Search | v1.0 | 3/3 | Complete | 2026-02-25 |
| 03.1.1. Cash & Dividends | v1.0 | 4/4 | Complete | 2026-02-25 |
| 4. Holdings & KPI Display | v1.1 | 0/TBD | Not started | - |
| 5. DCF Calculator | v1.1 | 0/TBD | Not started | - |
| 6. Performance Graph | v1.1 | 0/TBD | Not started | - |
| 7. Dividend Tracking | v1.1 | 0/TBD | Not started | - |
| 8. Watchlist | v1.1 | 0/TBD | Not started | - |
