# Roadmap: Depot Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–3.1.1 (shipped 2026-02-25)
- ✅ **v1.1 Analytics** — Phases 4–9 (shipped 2026-02-27)
- 🚧 **v2.0 User Experience** — Phases 10–14 (in progress)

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

### 🚧 v2.0 User Experience (In Progress)

**Milestone Goal:** Transform the app from functional tool to polished daily-driver — stable baseline with no regressions, inline trend context, portfolio overview dashboard, and full data portability via CSV.

- [x] **Phase 10: Foundation Fixes** — 3/3 plans — completed 2026-02-28
- [x] **Phase 11: Display Enhancements** — Sparklines and DCF sensitivity table over existing data (completed 2026-02-28)
- [x] **Phase 12: Portfolio Dashboard** — Aggregate totals, allocation chart, and depot card sparklines (completed 2026-02-28)
- [x] **Phase 13: Bulk Data Entry and CSV** — Multi-row form, CSV export, and CSV import with validation (completed 2026-02-28)
- [x] **Phase 14: v2.0 Cleanup** — Remove orphaned dead code, verify clean build for milestone archival (completed 2026-02-28)

## Phase Details

### Phase 10: Foundation Fixes
**Goal**: Users experience a stable, correctly-behaving app — no broken valuations, no duplicate nav, editable transactions, connected watchlist, and correct multi-currency dividend display
**Depends on**: Nothing (first phase of v2.0)
**Requirements**: NAV-01, NAV-02, NAV-03, NAV-04, NAV-05, TXN-01, TXN-02, TXN-03, ANLX-01, ANLX-02, FIX-01
**Success Criteria** (what must be TRUE):
  1. On mobile, only the hamburger menu is visible for navigation — no bottom tab bar appears on any page
  2. Clicking a stock ticker in holdings or watchlist navigates directly to the DCF page for that stock
  3. Valuation data (P/E, P/B, EV/EBITDA) loads correctly for a newly added stock without requiring a manual page refresh
  4. User can open an edit dialog pre-filled with a transaction's current values, change them, and save; user can delete a transaction with a confirmation step
  5. Watchlist shows an "In Depot" badge on any stock the user already owns; dividend calendar shows the native currency per dividend row
**Plans**: 3 plans
  - [x] 10-01-PLAN.md — Navigation polish and typography (NAV-01, NAV-02, NAV-03, NAV-04, NAV-05)
  - [x] 10-02-PLAN.md — Transaction edit, delete, and quick-add repeat (TXN-01, TXN-02, TXN-03)
  - [x] 10-03-PLAN.md — Data correctness: watchlist badge, dividend currency, valuation fix (ANLX-01, ANLX-02, FIX-01)

### Phase 11: Display Enhancements
**Goal**: Holdings, watchlist, and DCF pages show richer data displays — trend sparklines and sensitivity table — without any new API or schema work
**Depends on**: Phase 10
**Requirements**: DISP-01, DISP-02, DISP-03
**Success Criteria** (what must be TRUE):
  1. Each row in the holdings table shows a 30-day price sparkline for that ticker, colored by trend direction
  2. Each row in the watchlist table shows a 30-day price sparkline for that ticker
  3. The DCF page shows a 5x5 sensitivity table (discount rate vs. terminal growth rate) with cells color-coded green/red relative to the current stock price
**Plans**: 3 plans
  - [ ] 11-01-PLAN.md — PriceSparkline component + holdings table sparklines (DISP-01)
  - [ ] 11-02-PLAN.md — Watchlist table sparklines (DISP-02)
  - [ ] 11-03-PLAN.md — DCF sensitivity table + tabular-nums formatting (DISP-03)

### Phase 12: Portfolio Dashboard
**Goal**: Users have a single "morning check" screen showing total portfolio value, P&L, and allocation across all owned depots, with per-depot sparklines
**Depends on**: Phase 11
**Requirements**: DASH-01, DASH-02, DASH-03, DASH-04
**Success Criteria** (what must be TRUE):
  1. Dashboard shows total market value and total P&L (absolute and %) aggregated across all depots the user owns — shared depots belonging to others are excluded
  2. Dashboard shows an allocation chart (donut or bar) with percentage per depot
  3. Each depot card on the dashboard shows a 30-day market value sparkline
  4. Multi-currency portfolios display separate totals per currency (e.g., EUR and USD shown separately, never summed together)
**Plans**: TBD

### Phase 13: Bulk Data Entry and CSV
**Goal**: Users can enter multiple transactions at once, export their transaction history as CSV, and import transactions from a CSV file with row-level validation and duplicate detection
**Depends on**: Phase 12
**Requirements**: TXN-04, TXN-05, TXN-06
**Success Criteria** (what must be TRUE):
  1. User can export all transactions for a depot as a CSV file that downloads immediately
  2. User can fill a multi-row spreadsheet form and submit multiple transactions in one action, with the form staying open pre-filled for quick consecutive entry
  3. User can upload a CSV file, see a preview table with per-row validation errors highlighted, and confirm import — duplicate transactions are flagged before any rows are written
**Plans**: TBD

### Phase 14: v2.0 Cleanup
**Goal**: Remove orphaned dead code from Phase 10 and confirm a clean build — milestone is ready to archive
**Gap Closure**: Addresses tech debt from v2.0 milestone audit
**Depends on**: Phase 13
**Requirements**: (none — cleanup only, no new requirements)
**Success Criteria** (what must be TRUE):
  1. `src/components/mobile-nav.tsx` is deleted; `grep -r MobileBottomNav src/` returns no results
  2. `npm run build` completes with no TypeScript errors after the deletion
**Plans**: 1 plan
  - [x] 14-01-PLAN.md — Delete mobile-nav.tsx dead code and verify clean build

## Progress

**Execution Order:**
Phases execute in numeric order: 10 → 11 → 12 → 13 → 14

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 10. Foundation Fixes | v2.0 | 3/3 | Complete | 2026-02-28 |
| 11. Display Enhancements | v2.0 | 3/3 | Complete | 2026-02-28 |
| 12. Portfolio Dashboard | v2.0 | 3/3 | Complete | 2026-02-28 |
| 13. Bulk Data Entry and CSV | v2.0 | 3/3 | Complete | 2026-02-28 |
| 14. v2.0 Cleanup | v2.0 | 1/1 | Complete | 2026-02-28 |
