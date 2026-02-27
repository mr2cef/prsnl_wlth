# Roadmap: Depot Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–3.1.1 (shipped 2026-02-25)
- 🚧 **v1.1 Analytics** — Phases 4–8 (in progress)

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

### 🚧 v1.1 Analytics (In Progress)

**Milestone Goal:** Equip value investors with analytical tools — KPIs per holding, personal watchlist with multi-tag filtering, DCF intrinsic value calculator, performance graph, and dividend calendar.

- [x] **Phase 4: Holdings KPI Display** — P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA per holding row with N/A fallback; establishes formatKpi utility (completed 2026-02-25)
- [x] **Phase 5: Watchlist** — Personal watchlist with add/remove via ticker search, multi-tag support, tag filter, and inline KPIs (completed 2026-02-25)
- [ ] **Phase 6: DCF Calculator** — Auto-populated two-stage DCF, user-adjustable inputs, saved overrides per (user, ticker), intrinsic value and margin of safety display
- [ ] **Phase 7: Performance Graph** — Daily depot snapshots via nightly job, invested capital vs. market value timeseries chart (recharts)
- [ ] **Phase 8: Dividend Calendar** — Upcoming ex-dates and estimated payouts from current holdings via calendarEvents nightly job extension
- [ ] **Phase 9: UX Polish & Nav Gaps** — DCF nav entry in sidebar/mobile, watchlist empty state fix (gap closure from audit)

## Phase Details

### Phase 4: Holdings KPI Display
**Goal**: Value investors can see five fundamental KPIs per holding row, with graceful N/A for any unavailable field
**Depends on**: Phase 2 (FundamentalsCache already populated), Phase 3 (holdings table exists)
**Requirements**: KPI-01
**Success Criteria** (what must be TRUE):
  1. Each holding row in a depot shows P/E, P/B, Dividend Yield, Debt/Equity, and EV/EBITDA sourced from the FundamentalsCache
  2. Any KPI field with no data from the API shows "N/A" — never 0, never blank, never an error state
  3. The formatKpi utility is the single path for rendering all KPI values across the app (holdings table, watchlist, DCF page)
**Plans**: 2 plans

Plans:
- [ ] 04-01-PLAN.md — TDD: formatKpi(value, decimals) utility with 6-case unit test suite
- [ ] 04-02-PLAN.md — Extend HoldingRow + HoldingsTable with 5 KPI columns; batch-fetch FundamentalsCache in depot RSC page

### Phase 5: Watchlist
**Goal**: Each user has a personal watchlist where they can track stocks independently of their depots, organized by free-form tags with inline KPI visibility
**Depends on**: Phase 4 (formatKpi utility required for watchlist KPI columns)
**Requirements**: WTCH-01, WTCH-02, WTCH-03, WTCH-04
**Success Criteria** (what must be TRUE):
  1. User can add any stock to their watchlist via live ticker search and remove it at any time, with no effect on any depot
  2. User can create tags and assign multiple tags to a watchlist entry
  3. User can filter the watchlist by selecting one or more tags, seeing only matching entries
  4. Each watchlist entry shows current price, P/E, and Dividend Yield sourced from the fundamentals cache (never triggers live API calls at page render)
**Plans**: 3 plans

Plans:
- [ ] 05-01-PLAN.md — Watchlist API routes: POST/DELETE entries, GET/POST tags, PUT tag assignment
- [ ] 05-02-PLAN.md — RSC page with compound data load, nav links in app-shell and mobile-nav
- [ ] 05-03-PLAN.md — Client components: WatchlistTable (filter, KPIs, tag editing) + AddToWatchlistDialog

### Phase 05.1: Hybrid Price Caching + Loading States (INSERTED)

**Goal:** Page renders never block on live API calls; users never see blank KPI values after a stock's first add — skeleton pulses appear while cache warms, then real data fills in automatically
**Requirements**: CACHE-01
**Depends on:** Phase 5
**Plans:** 4/4 plans complete

Plans:
- [ ] 05.1-01-PLAN.md — Service layer: add getCachedQuoteSWR (SWR variant) and warmTickerCache to service.ts
- [ ] 05.1-02-PLAN.md — Wire: swap getCachedQuote → getCachedQuoteSWR in RSC pages; add cache warming to POST routes
- [ ] 05.1-03-PLAN.md — Watchlist client skeletons: kpisLoading in WatchlistRow, Skeleton cells, polling loop in WatchlistClient
- [ ] 05.1-04-PLAN.md — Holdings client skeletons: isLoading in HoldingsTable, onAdded in AddTransactionDialog, DepotHoldingsSection client boundary

### Phase 6: DCF Calculator
**Goal**: Users can compute an intrinsic value estimate for any stock, with inputs auto-populated from financial data, adjustable by the user, and saved persistently per (user, ticker)
**Depends on**: Phase 4 (KPI data quality validated, fundamentals cache confirmed reliable)
**Requirements**: DCF-01, DCF-02, DCF-03
**Success Criteria** (what must be TRUE):
  1. Opening the DCF calculator for any stock pre-populates growth rate, discount rate, terminal growth, and projection years from cached fundamentals
  2. Editing any input immediately updates the computed intrinsic value per share without a page reload
  3. User's adjusted inputs are saved per (user, ticker) and persist across sessions; a "Reset to API data" button restores defaults
  4. The calculator shows intrinsic value, current market price, and margin of safety side by side; when FCF data is unavailable the calculator shows a "Data unavailable — enter manually" state rather than displaying a zero or misleading value
**Plans**: 3 plans

Plans:
- [ ] 06-01-PLAN.md — TDD: Migrate DcfOverride schema to three-stage model + computeDcf() pure function with unit tests
- [ ] 06-02-PLAN.md — RSC page at /dcf/[ticker], PUT/DELETE API route, DcfCalculator client component with dual display and auto-save
- [ ] 06-03-PLAN.md — Entry-point links: make ticker cells in HoldingsTable and WatchlistTable link to /dcf/[ticker]

### Phase 7: Performance Graph
**Goal**: Each depot shows an interactive performance chart (invested capital vs. market value) with KPI score cards, time range presets, and brush scrubber — computed on-demand from transaction history + historical prices (no snapshot table)
**Depends on**: Phase 3 (computeHoldings and transaction data), Phase 2 (PriceCache for historical price lookup)
**Requirements**: PERF-01, PERF-02
**Success Criteria** (what must be TRUE):
  1. Each depot page shows a two-series area/line chart: invested capital (subtle area) and market value (bold line), with green/red gap fill indicating profit/loss periods
  2. KPI score cards above the chart show total return %, CAGR, total invested, market value, and gain/loss — updating when the visible time range changes
  3. Time range preset buttons (1M, 3M, 6M, 1Y, All) and a brush/scrubber control the visible chart domain
  4. A depot with no transactions shows a "History starts accumulating from today" placeholder instead of an empty chart
**Plans**: 2 plans

Plans:
- [ ] 07-01-PLAN.md — Computation engine (computePerformanceTimeline) + API route + install shadcn chart
- [ ] 07-02-PLAN.md — Chart UI components (DepotPerformanceChart, KPI cards, presets, brush) + wire into depot page

### Phase 8: Dividend Calendar
**Goal**: Users see a dividend calendar of upcoming ex-dates and estimated payouts for all stocks currently held in their depots
**Depends on**: Phase 7 (nightly job extension pattern established; calendarEvents fetching added alongside snapshot writing)
**Requirements**: DIVS-01, DIVS-02
**Success Criteria** (what must be TRUE):
  1. The dividend calendar page lists upcoming ex-dividend dates and estimated payout amounts (shares held × dividend per share) for all stocks in the user's depots
  2. Tickers with no calendar data from the API are silently omitted — no empty rows, no error states, no broken entries
**Plans**: 2 plans

Plans:
- [ ] 08-01-PLAN.md — Data pipeline: fetchAndUpsertCalendarEvents helper, nightly job extension, manual refresh API route
- [ ] 08-02-PLAN.md — UI: /dividends RSC page with DividendCalendarTable, nav wiring (sidebar + mobile)

### Phase 9: UX Polish & Nav Gaps
**Goal**: Close non-critical gaps from v1.1 audit — add DCF calculator nav entry points and fix watchlist empty state UX
**Depends on**: Phase 6 (DCF page exists), Phase 5 (watchlist page exists)
**Requirements**: DCF-01 (discoverability), WTCH-01 (empty state UX)
**Gap Closure:** Closes integration gap DCF-NAV, flow gap DCF-DIRECT-NAV, tech debt items from v1.1 audit
**Success Criteria** (what must be TRUE):
  1. Sidebar and mobile nav include a DCF Calculator link that navigates to /dcf
  2. Watchlist empty state shows "Add Stock" button instead of "Refresh" button
  3. All 3 tech debt items from v1.1-MILESTONE-AUDIT.md are resolved
**Plans**: TBD

Plans:
- [ ] 09-01-PLAN.md — Add DCF nav link to sidebar (app-shell.tsx) and mobile nav (mobile-nav.tsx); fix watchlist empty state button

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
| 4. Holdings KPI Display | v1.1 | 2/2 | Complete | 2026-02-25 |
| 5. Watchlist | v1.1 | 3/3 | Complete | 2026-02-25 |
| 05.1. Hybrid Price Caching | 4/4 | Complete    | 2026-02-26 | - |
| 6. DCF Calculator | v1.1 | 0/TBD | Not started | - |
| 7. Performance Graph | v1.1 | 0/TBD | Not started | - |
| 8. Dividend Calendar | v1.1 | 0/TBD | Not started | - |
| 9. UX Polish & Nav Gaps | v1.1 | 0/TBD | Not started | - |
