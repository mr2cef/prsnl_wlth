# Roadmap: Depot Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–3.1.1 (shipped 2026-02-25)
- ✅ **v1.1 Analytics** — Phases 4–9 (shipped 2026-02-27)
- ✅ **v2.0 User Experience** — Phases 10–14 (shipped 2026-02-28)
- 🚧 **v2.1 Analytics & Polish** — Phases 15–18 (in progress)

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

<details>
<summary>✅ v1.1 Analytics (Phases 4–9) — SHIPPED 2026-02-27</summary>

- [x] Phase 4: Holdings KPI Display — 2/2 plans — completed 2026-02-25
- [x] Phase 5: Watchlist — 3/3 plans — completed 2026-02-25
- [x] Phase 05.1: Hybrid Price Caching + Loading States — 4/4 plans — completed 2026-02-26
- [x] Phase 6: DCF Calculator — 3/3 plans — completed 2026-02-26
- [x] Phase 7: Performance Graph — 2/2 plans — completed 2026-02-27
- [x] Phase 8: Dividend Calendar — 2/2 plans — completed 2026-02-27
- [x] Phase 9: UX Polish & Nav Gaps — 1/1 plan — completed 2026-02-27

See archive: `.planning/milestones/v1.1-ROADMAP.md`

</details>

<details>
<summary>✅ v2.0 User Experience (Phases 10–14) — SHIPPED 2026-02-28</summary>

- [x] Phase 10: Foundation Fixes — 3/3 plans — completed 2026-02-28
- [x] Phase 11: Display Enhancements — 3/3 plans — completed 2026-02-28
- [x] Phase 12: Portfolio Dashboard — 3/3 plans — completed 2026-02-28
- [x] Phase 13: Bulk Data Entry and CSV — 3/3 plans — completed 2026-02-28
- [x] Phase 14: v2.0 Cleanup — 1/1 plan — completed 2026-02-28

See archive: `.planning/milestones/v2.0-ROADMAP.md`

</details>

### 🚧 v2.1 Analytics & Polish (In Progress)

**Milestone Goal:** Deepen analytical capabilities (total return with dividends, multicurrency FX conversion, stock analysis page) and polish remaining UX gaps (number formatting, performance graph, responsive bulk entry).

- [x] **Phase 15: Returns & Display Foundation** — Total return calculation, number formatting, and low-complexity polish items (completed 2026-03-01)
- [x] **Phase 16: Performance Graph** — Cash area, market value correction, and dynamic Y-axis (completed 2026-03-01)
- [x] **Phase 17: FX Conversion** — Multicurrency support via FxRateCache and Yahoo FX pairs (completed 2026-03-01)
- [x] **Phase 18: Stock Analysis Page** — Unified per-ticker analysis view with price chart, fundamentals, and company info (completed 2026-03-04)
- [x] **Phase 18.1: v2.1 Cleanup** — Delete stale /dcf pages, fix currency hardcode, remove dead props, consolidate duplicates (completed 2026-03-06)

## Phase Details

### Phase 15: Returns & Display Foundation
**Goal**: Users see accurate total return figures that include dividend income, and all financial numbers display with proper formatting throughout the app
**Depends on**: Nothing (first phase of v2.1)
**Requirements**: RETN-01, RETN-02, PLSH-01, PLSH-02, PLSH-03, PLSH-04, HSKP-01, HSKP-02
**Success Criteria** (what must be TRUE):
  1. Holdings P&L column shows total return % (capital gain + dividends received) alongside unrealised P&L %, and depot KPI cards reflect total return
  2. All financial figures throughout the app display with thousand separators and compact k/M notation where appropriate (no raw unformatted numbers)
  3. Bulk entry dialog is wider on desktop screens (sm:max-w-4xl) and bulk action buttons are hidden on mobile
  4. Shared and public depot cards are visually distinguishable from owned private depots (badge, border, or tint)
  5. Dead code (watchlist-actions.tsx) is deleted and database migration step is documented in setup instructions
**Plans**: 6 plans

Plans:
- [x] 15-01-PLAN.md — Number formatting and thousand separators
- [x] 15-02-PLAN.md — Total return with dividends and format sweep
- [x] 15-03-PLAN.md — Polish items (bulk dialog, depot visuals, dead code, migration docs)
- [x] 15-04-PLAN.md — Gap closure: decimal places, dialog width, depot layout
- [x] 15-05-PLAN.md — Gap closure: performance graph dividend visualization
- [ ] 15-06-PLAN.md — Gap closure: wire totalDividends prop to KPI cards

### Phase 16: Performance Graph
**Goal**: Users see an accurate, readable performance graph where the Y-axis zooms to the relevant range, idle cash is visible as a gray area, and the market value line represents true depot value including cash
**Depends on**: Phase 15
**Requirements**: PERF-01, PERF-02, PERF-03
**Success Criteria** (what must be TRUE):
  1. Performance graph Y-axis scales dynamically to the data range (no fixed 0 baseline that flattens meaningful movements)
  2. A gray area beneath the market value line shows idle cash balance over time, reflecting CASH_IN, CASH_OUT, DIVIDEND, BUY, and SELL events
  3. The market value line shows true total depot value (stock holdings + cash balance), not just stock market value
**Plans**: 2 plans

Plans:
- [ ] 16-01-PLAN.md — Extend ChartPoint with cash tracking and migrate all consumers
- [ ] 16-02-PLAN.md — Rebuild chart with stacked areas, dynamic Y-axis, and updated tooltip

### Phase 17: FX Conversion
**Goal**: Users with multicurrency depots see all holdings and portfolio totals converted to the depot's base currency, giving a single unified view of what their money is worth
**Depends on**: Phase 15
**Requirements**: FX-01, FX-02, FX-03
**Success Criteria** (what must be TRUE):
  1. Each holding's current market value is displayed in the depot's base currency (converted from the stock's native currency using live FX rates)
  2. The portfolio dashboard shows unified totals per depot base currency, collapsing previously fragmented per-currency buckets into one number
  3. FX rates are fetched from Yahoo Finance FX pair tickers and cached in FxRateCache with the same TTL as stock quotes; stale rates are refreshed automatically
**Plans**: 3 plans

Plans:
- [ ] 17-01-PLAN.md — FxRateCache schema + service layer + conversion utility + unit tests
- [ ] 17-02-PLAN.md — Depot holdings FX conversion with dual-currency display
- [ ] 17-03-PLAN.md — Dashboard FX consolidation and allocation chart weighting

### Phase 18: Stock Analysis Page
**Goal**: Users can open a per-ticker analysis page that shows a 1-year price chart, all fundamentals, the DCF calculator, and company description — giving value investors a single destination for research
**Depends on**: Phase 15
**Requirements**: STCK-01, STCK-02, STCK-03, STCK-04
**Success Criteria** (what must be TRUE):
  1. A stock analysis page is accessible per ticker (from holdings rows and watchlist rows) showing a 1-year historical price chart built from PriceCache data
  2. The page displays a fundamentals card with all cached KPIs: P/E, P/B, D/E, EV/EBITDA, Dividend Yield, EPS, Revenue, FCF, and Market Cap
  3. The DCF calculator is accessible on the stock analysis page (existing functionality, same or linked location)
  4. The page shows company description and sector/industry from Yahoo Finance assetProfile
**Plans**: TBD

Plans:
- [ ] 18-01: TBD
- [ ] 18-02: TBD
- [ ] 18-03: TBD

### Phase 18.1: v2.1 Cleanup
**Goal**: Close integration gaps and tech debt identified by milestone audit — delete stale /dcf pages, fix currency hardcode, remove dead props, consolidate duplicate components
**Depends on**: Phase 18
**Requirements**: STCK-01, STCK-03, RETN-02 (integration fixes)
**Gap Closure**: Closes INT-01, INT-02, INT-03 from v2.1 audit + tech debt
**Success Criteria** (what must be TRUE):
  1. Navigating to `/dcf` or `/dcf/TICKER` redirects to `/stocks` or `/stocks/TICKER` (old pages deleted)
  2. `price-history` route uses actual stock currency on backfill (not hardcoded "USD")
  3. Dead `totalDividends` prop removed from `depot-kpi-cards.tsx` and call sites
  4. Single ticker search component used across the app (no duplicate)
  5. DCF calculator uses shared `formatCurrency` from `format.ts` (no local formatter)
**Plans**: 2 plans

Plans:
- [ ] 18.1-01-PLAN.md — Integration fixes: delete /dcf pages, fix currency hardcode, remove dead prop
- [ ] 18.1-02-PLAN.md — Tech debt: consolidate ticker search, replace local DCF formatter

## Progress

**Execution Order:**
Phases execute in numeric order: 15 → 16 → 17 → 18 → 18.1

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 10. Foundation Fixes | v2.0 | 3/3 | Complete | 2026-02-28 |
| 11. Display Enhancements | v2.0 | 3/3 | Complete | 2026-02-28 |
| 12. Portfolio Dashboard | v2.0 | 3/3 | Complete | 2026-02-28 |
| 13. Bulk Data Entry and CSV | v2.0 | 3/3 | Complete | 2026-02-28 |
| 14. v2.0 Cleanup | v2.0 | 1/1 | Complete | 2026-02-28 |
| 15. Returns & Display Foundation | 6/6 | Complete    | 2026-03-01 | - |
| 16. Performance Graph | 2/2 | Complete    | 2026-03-01 | - |
| 17. FX Conversion | 3/3 | Complete    | 2026-03-01 | - |
| 18. Stock Analysis Page | 5/5 | Complete   | 2026-03-04 | - |

### Phase 19: Bulk Dialog & Chart Redesign

**Goal:** [To be planned]
**Requirements**: TBD
**Depends on:** Phase 18
**Plans:** 2/2 plans complete

Plans:
- [ ] TBD (run /gsd:plan-phase 19 to break down)
