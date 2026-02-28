# Project Research Summary

**Project:** Depot Manager — v2.0 User Experience
**Domain:** Value Investor Portfolio Tracker (self-hosted, Next.js / SQLite)
**Researched:** 2026-02-27
**Confidence:** HIGH

## Executive Summary

Depot Manager v2.0 is an incremental UX milestone on an already-functioning portfolio tracker. The existing stack (Next.js 16, React 19, Prisma/SQLite, shadcn/ui, recharts, yahoo-finance2, react-hook-form, Better Auth) covers nearly all of what v2.0 needs — the only new dependencies are `papaparse` for CSV parsing and a recharts upgrade to 3.7.0 for correct React 19 peer dependency resolution. All 14 planned features work with existing data (PriceCache, DepotSnapshot, Transaction, Dividend tables are all already populated). There are no new data model changes, no new external data sources requiring API keys, and no architectural pivots.

The recommended build sequence starts with low-risk, high-impact fixes (remove duplicate bottom nav, fix transaction editing, fix valuation loading bug) to immediately eliminate the most visible UX regressions, then layers in new display components (sparklines, DCF sensitivity table) that consume data already in the database, then builds the dashboard as an aggregation layer over existing depot logic, and finishes with bulk data entry / CSV import as the most complex UX surface. The entire v2.0 feature set can be delivered without touching the database schema or the existing API contracts.

The top risk is subtle data correctness: mixed-currency totals that silently sum USD and EUR, duplicate transactions created by CSV re-import, partial bulk inserts on validation failure, and dashboard aggregation that accidentally includes shared depots in a user's own portfolio total. All four of these are silent failures — no crash, no error — just wrong numbers. Each has a clear mitigation (currency grouping instead of summing, duplicate detection pass, atomic `$transaction()` for bulk inserts, `ownerId`-only filter for portfolio totals) that must be built in before the feature ships.

---

## Key Findings

### Recommended Stack

The existing stack requires only two changes. Upgrade recharts from 2.15.4 to 3.7.0 to resolve the React 19 peer dependency mismatch (migration risk is LOW — no breaking changes apply to current usage). Add `papaparse@5.5.3` + `@types/papaparse@5.5.2` for CSV parsing in both browser (import preview) and server (route handler export) contexts. Multi-currency dividend conversion, where needed, uses Frankfurter (`api.frankfurter.dev`) — free, no API key, ECB-backed — via `fetch()` in server-side code only.

**Core technologies (changes only):**
- `recharts@3.7.0`: Upgrade from 2.15.4 — correct React 19 peer dep; identical sparkline API
- `papaparse@5.5.3`: CSV import/export — zero deps, RFC 4180 compliant, works both in browser and server route handlers
- `@types/papaparse@5.5.2`: TypeScript types for papaparse (dev dependency)
- Frankfurter API (no npm package): Historical FX rates via `fetch()` — free, no key, server-side only

**Explicitly excluded:** react-papaparse (unmaintained), TanStack Table (overkill for form entry), currency.js/dinero.js (existing Intl.NumberFormat sufficient), react-dropzone (shadcn file input is adequate), SWR/TanStack Query (RSC + route handlers cover all cases).

### Expected Features

All 14 features map cleanly to the existing codebase. No feature requires a new data source or a schema change.

**Must have (table stakes):**
- Portfolio dashboard with aggregate totals (total value, P&L, allocation) — users expect a morning-check screen
- Edit / delete a transaction — data entry mistakes require correction; overdue since v1.0
- Navigation reduced to one mechanism — dual bottom-nav + hamburger wastes 64px and creates inconsistency
- DCF sensitivity table — expected since DCF calculator is live; standard finance tool
- Watchlist "In Depot" indicator — watchlist and holdings feel disconnected without it
- Valuation loading bug fix — blank valuations on new tickers undermine trust in the data layer

**Should have (differentiators):**
- Sparklines in holdings, watchlist, and depot cards — trend directionality at a glance; data already in PriceCache
- Multi-row / spreadsheet-style transaction entry — batch historical data entry; multi-row is the right pattern
- CSV export — data portability and backup; always expected in personal finance tools
- CSV import with preview and validation — onboarding from broker exports; preview step is non-negotiable UX
- Multi-currency dividend display — schema is ready; display layer needs to show native currency per row
- Quick-add repeat mode — real-time entry of consecutive same-day transactions

**Defer to v3+:**
- FX conversion of dividends to depot base currency — no reliable FX source in v2.0 stack; show native currency
- Column mapping wizard for CSV import — overkill for a fixed-format documented schema
- Broker OAuth / API integration — security surface; CSV covers the bulk-load case
- Real-time price refresh — wrong cadence for value investors; 24h TTL cache is correct
- Historical P&L per position over time — high storage volume; depot-level snapshot covers "is my money growing?"

### Architecture Approach

v2.0 extends the established RSC-first architecture without altering it. All new pages follow the same pattern: RSC page queries Prisma directly, serializes `Decimal`→`string` at the RSC boundary, and passes plain objects to client section components that own state and post-mutation refreshes via `router.refresh()`. The five critical patterns to follow are: (1) RSC-first with Decimal serialization, (2) SWR-style non-blocking price fetching via `getCachedQuoteSWR`, (3) batch DB reads with `findMany` + Map (never N+1 per-ticker loops), (4) client section components isolating all interactive state, and (5) `canWrite`/`canRead` authorization on every mutating API route.

**New files (8 total):**
1. `src/components/dashboard-summary-cards.tsx` — total value, P&L, P&L% KPI cards across all depots
2. `src/components/allocation-chart.tsx` — Recharts PieChart for ticker/depot allocation
3. `src/components/sparkline-chart.tsx` — 40px Recharts line, no axes; reused in all table rows
4. `src/components/multi-row-transaction-form.tsx` — spreadsheet N-row entry with quick-add repeat mode
5. `src/components/csv-import-dialog.tsx` — papaparse parse, preview table, per-row validation, confirm
6. `src/components/dcf-sensitivity-table.tsx` — growth × discount rate matrix using `computeDcf()`
7. `src/app/api/depots/[id]/transactions/bulk/route.ts` — atomic batch creation via `prisma.$transaction()`
8. `src/app/api/depots/[id]/transactions/[txnId]/route.ts` — PUT (update) and DELETE single transaction

**Modified files (13 total):** dashboard page, watchlist page, depot page, app-shell (remove bottom nav), holdings-table, watchlist-table, transaction-history, depot-holdings-section, dcf-calculator, dividend-calendar-table, add-transaction-dialog, transactions API route (verify cache warm, add CSV export), mobile-nav (delete).

### UI Design Direction

The current UI exhibits the "AI-generated shadcn template" pattern: uniform card sizing, tiny KPI numbers, proportional (not tabular) digit spacing, duplicate navigation surfaces, and no visual hierarchy between primary data and secondary metadata. The fix is not a redesign — it is targeted application of fintech layout conventions to the existing components.

**Highest-impact changes (ordered by effort):**
1. Add `tabular-nums` class to all financial numbers — 30 minutes, immediately professional
2. Increase KPI card values from `text-sm` to `text-2xl`/`text-3xl` — transforms cards into statements
3. Mobile holdings: switch from horizontal-scroll table to stacked card rows (ticker + P&L on top line)
4. Replace `bg-accent` active nav state with `border-l-2 border-primary` — eliminates strongest template tell
5. Dashboard: bento grid layout (portfolio value hero occupies 2/3 width, not equal cards)
6. Mobile top bar: `bg-background/80 backdrop-blur-md` frosted glass + contextual page title

**Fintech references:** Fey (hero numbers + data density), Linear (left-border nav state), Stripe Dashboard (stat strips), Snowball Analytics (allocation hierarchy).

### Critical Pitfalls

1. **Mixed-currency totals** — summing USD + EUR holdings into a single number produces a wrong figure. Mitigation: group all aggregates by currency; never sum across currency boundaries. Add `// ASSUMES fxRate=1` comment wherever this limitation applies. (Phases: dashboard, dividend display)

2. **Dashboard privacy leak** — using the depot visibility OR clause (`ownerId OR isPublic OR shares`) for portfolio totals includes other users' shared depots in "My Portfolio." Mitigation: enforce `ownerId: session.user.id` exclusively for ownership aggregation. (Phase: dashboard)

3. **CSV import creates duplicates on re-import** — no idempotency check means re-importing an exported file doubles the transaction count and corrupts WACB cost basis silently. Mitigation: duplicate detection pass on `(depotId, date, type, ticker, price, quantity)` before any writes; preview step is mandatory. (Phase: CSV import)

4. **Bulk insert partial failure corrupts state** — calling the single-row endpoint N times via `Promise.all()` commits rows 1–K before row K+1 fails, leaving the database in an inconsistent state. Mitigation: dedicated `/bulk` endpoint wrapping all inserts in `prisma.$transaction()`. Never loop the single-row endpoint. (Phase: bulk entry)

5. **Sparkline flat line for new tickers** — `PriceCache` contains only today's entry for newly added stocks; a one-point array renders as a flat line with no indication that history is missing. Mitigation: check row count before rendering; show "insufficient history" skeleton when fewer than 3 rows exist; trigger `yf.historical()` backfill in `after()`. (Phase: sparklines)

6. **Valuation race condition** — moving `warmTickerCache` to `after()` unconditionally breaks new-ticker warm path; RSC re-renders before cache write completes. Mitigation: preserve the two-path logic (synchronous warm on cache-miss, background warm on stale). Fix the bug at the UI layer (delayed `router.refresh()` retry), not by changing the warm path. (Phase: valuation bug fix — must be first)

---

## Implications for Roadmap

Based on combined research, a 4-phase structure is recommended, matching the dependency ordering in both FEATURES.md and ARCHITECTURE.md. Each phase is internally consistent (features share the same technical surface), and phases are ordered so later phases consume infrastructure from earlier ones.

### Phase 1: Foundation Fixes and Zero-Dependency Additions

**Rationale:** These features have no new data dependencies and change existing components minimally or subtractively. They eliminate the most visible UX regressions before any new surfaces are built on top of the app. The valuation bug fix belongs here because sparklines (Phase 2) depend on PriceCache being populated correctly. Navigation cleanup belongs here because it removes the bottom nav before new dashboard UI is built.

**Delivers:** A stable, correct daily driver — no broken valuations, no duplicate nav, editable transaction history, correct multi-currency dividend display, connected watchlist/holdings.

**Features from FEATURES.md:**
- Remove mobile bottom nav (P0)
- Valuation loading bug fix (P0)
- Transaction edit / delete (P0)
- Watchlist "In Depot" indicator (P1)
- Quick-add repeat mode (P1)
- Multi-currency dividend display verification/fix (P1)

**Critical pitfalls to avoid:**
- Valuation race condition: preserve two-path warm logic; fix at UI layer only
- Navigation regression: test on 375px mobile viewport before merging; remove `pb-16` in same commit as bottom nav removal
- Transaction type locking: do not allow `type` field to change on edit (corrupts WACB)

**Research flag:** Standard patterns — no phase research needed.

---

### Phase 2: Display Enhancements Over Existing Data

**Rationale:** These features add new UI components over data that already exists in the database. SparklineChart is a leaf component with no upstream dependencies — it must exist before Phase 3 (dashboard) consumes it. DCF sensitivity table is pure client computation and has no dependencies.

**Delivers:** Richer, more premium-feeling data displays without any new API or schema work.

**Features from FEATURES.md:**
- Sparklines in holdings table and watchlist table (P1)
- DCF sensitivity table (P1)

**UI design applications:**
- SparklineChart: 40px Recharts LineChart, no axes, `isAnimationActive={false}`, color-coded by 30d trend direction
- DCF sensitivity: 5×5 matrix using fixed discount-rate / terminal-growth-rate axes; green = undervalued vs current price

**Stack requirement:** Recharts upgrade to 3.7.0 before sparklines are built.

**Critical pitfalls to avoid:**
- Sparkline flat line: check PriceCache row count; show "insufficient history" skeleton; trigger `yf.historical()` backfill via `after()`
- N+1 query: batch all sparkline data in one `prisma.priceCache.findMany({ where: { ticker: { in: tickers } } })` call
- Recharts in RSC: all chart components require `"use client"` directive

**Research flag:** Standard patterns — Recharts sparkline pattern is well-documented.

---

### Phase 3: Portfolio Dashboard

**Rationale:** Dashboard aggregates holdings engine across multiple depots — higher computation surface than Phase 1–2 but uses only existing data. It must consume SparklineChart from Phase 2 (depot card sparklines). Building dashboard after Phase 1 means transaction editing is already correct, so the dashboard shows clean data.

**Delivers:** The "morning check" screen — total portfolio value, P&L across all depots, allocation chart, depot card sparklines.

**Features from FEATURES.md:**
- Dashboard aggregate KPIs: total value, total P&L, P&L% (P1)
- Allocation chart by depot (P1)
- Dashboard depot card sparklines using DepotSnapshot data (P2)

**Architecture:** RSC page queries Prisma directly (no new API route needed). `computeHoldings()` called per depot; `getCachedQuoteSWR()` called with `Promise.all()` over all unique tickers. All Decimals serialized before passing to client components.

**UI design applications:**
- Bento grid layout: portfolio value hero in 2/3 width at desktop, P&L strip below, allocation chart + holdings summary side by side
- Hero metric: `text-4xl font-bold tabular-nums tracking-tight`
- Multi-currency: show separate EUR/USD totals; never sum across currencies

**Critical pitfalls to avoid:**
- Dashboard privacy leak: `ownerId: session.user.id` filter only — never use visibility OR clause for portfolio totals
- Mixed-currency totals: group by currency; never `.reduce()` across mixed currency rows
- Performance: batch all ticker price reads; do not call `computePerformanceTimeline` for each depot on dashboard

**Research flag:** Standard patterns — RSC aggregation pattern is already established in the depot page.

---

### Phase 4: Bulk Data Entry and CSV

**Rationale:** This phase has the most new UI surface area and the most risk. CSV import is the most complex feature in v2.0 (validation, preview, duplicate detection). Multi-row transaction form requires the bulk API endpoint, which CSV import also reuses. Building CSV export first (trivial) validates the export format before building the import that must accept it.

**Delivers:** Full data portability and batch entry — users can onboard historical data without manual one-at-a-time entry.

**Features from FEATURES.md:**
- CSV export (P1) — built first to validate the format
- Multi-row / spreadsheet transaction form (P2)
- CSV import with preview and validation (P2)

**Architecture:**
- Bulk API endpoint (`/api/depots/:id/transactions/bulk`) is prerequisite — build it first
- CSV import is client-side parse (papaparse in browser) + preview table + confirm → bulk endpoint (JSON body, not multipart)
- Quick-add repeat mode: built into MultiRowTransactionForm as local state; keeps dialog open post-submit

**Stack requirement:** `papaparse@5.5.3` must be installed before this phase.

**Critical pitfalls to avoid:**
- CSV import duplicates: duplicate detection pass on `(depotId, date, type, ticker, price, quantity)` before any writes
- Date locale mis-parse: validate all date fields against `/^\d{4}-\d{2}-\d{2}$/`; reject non-ISO format with per-row error in preview
- Partial bulk insert: `prisma.$transaction()` wrapping all inserts; never `Promise.all()` over single-row endpoint
- fxRate injection: always hardcode `fxRate: 1` server-side regardless of CSV content
- Large file freeze: cap CSV imports at 1MB; papaparse streaming for larger files if needed

**Research flag:** CSV import preview/validation UX is the most novel UI surface in v2.0. Consider light task-level research during planning for the validation preview pattern.

---

### Phase Ordering Rationale

- **Phase 1 first** because it fixes bugs and removes regressions. Every subsequent phase builds on a stable baseline.
- **Phase 2 before Phase 3** because SparklineChart is a leaf component consumed by the dashboard depot cards.
- **Phase 3 before Phase 4** because dashboard needs correct transaction data — Phase 1 ensures transaction editing is in place.
- **Phase 4 last** because it requires the bulk API endpoint (internal dep), introduces the most new code surface, and carries the highest correctness risk (duplicate detection, atomic insert).

### Research Flags

Phases that need deeper research during planning:
- **Phase 4 (CSV import):** The preview/validation UX pattern — row-level error highlighting, confirm-before-commit flow — has multiple implementation approaches. Consider a short research spike during planning.

Phases with standard, well-documented patterns (skip research-phase):
- **Phase 1:** All changes are deletions or small modifications to existing components. No new patterns.
- **Phase 2:** Recharts sparkline + computeDcf sensitivity table are both documented patterns in the existing codebase.
- **Phase 3:** RSC aggregation is the same pattern as `depots/[id]/page.tsx` applied across multiple depots.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All package versions verified via npm registry; Frankfurter API confirmed operational; recharts migration guide assessed for breaking changes |
| Features | HIGH | Codebase is ground truth; existing components and schema confirmed via direct inspection; feature boundaries are unambiguous |
| Architecture | HIGH | All integration points grounded in direct codebase analysis of actual files; no speculative patterns |
| Pitfalls | HIGH | Pitfalls derived from codebase inspection (actual fxRate hardcoding, actual duplicate navItems, actual two-path warm logic) — not generic warnings |
| UI Design | HIGH | Specific to current component audit; references verified against fintech design literature |

**Overall confidence:** HIGH

### Gaps to Address

- **Valuation bug root cause:** The bug is hypothesized (RSC render races with `router.refresh()`) but not confirmed. Root cause must be verified during implementation by inspecting actual timing of `warmTickerCache` vs. RSC render. The fix approach (delayed refresh retry) is the right starting point.

- **Multi-currency dividend UI current behavior:** FEATURES.md flags LOW confidence on whether `Dividend.currency` is currently displayed or ignored in `dividend-calendar-table.tsx`. Needs code inspection during Phase 1 implementation to determine whether it is a display bug or an already-working feature.

- **Sparkline backfill concurrency:** PITFALLS.md warns that launching `yf.historical()` for 10+ never-cached tickers simultaneously may hit Yahoo Finance rate limits. The `p-limit` concurrency cap strategy is noted but not sized. Determine the safe concurrency limit (likely 3) during Phase 2 implementation.

- **Mobile multi-row form usability:** FEATURES.md flags MEDIUM confidence that horizontal scroll on the spreadsheet form is acceptable on mobile. This may need a column-hiding fallback for narrow viewports if usability testing reveals friction.

---

## Sources

### Primary (HIGH confidence)

- **Codebase (direct inspection):** `src/app/(app)/depots/[id]/page.tsx`, `src/lib/holdings.ts`, `src/lib/dcf.ts`, `src/lib/stock/service.ts`, `src/app/api/depots/[id]/transactions/route.ts`, `src/components/app-shell.tsx`, `src/components/mobile-nav.tsx`, `prisma/schema.prisma` — all architecture patterns, data models, existing behavior
- **npm registry:** recharts@3.7.0, papaparse@5.5.3, @types/papaparse@5.5.2 — confirmed latest stable versions
- **github.com/recharts/recharts/wiki/3.0-migration-guide** — breaking changes assessed; none apply to current codebase
- **frankfurter.dev** — free, no key, ECB-backed FX API; `/v1/latest` and `/v1/YYYY-MM-DD` endpoints confirmed
- **react-hook-form.com/docs/usefieldarray** — `useFieldArray` API confirmed in v7 (already installed)

### Secondary (MEDIUM confidence)

- **papaparse.com/docs** — `header`, `skipEmptyLines`, `dynamicTyping` options confirmed
- **Wall Street Prep, Breaking Into Wall Street** — DCF sensitivity table as standard finance tool
- **Eleken, Merge Rocks, UX Movement, Pencil & Paper** — fintech layout patterns, mobile table conventions
- **FusionCharts, PatternFly design guidelines** — sparkline UX conventions
- **Portfolio Performance manual** — CSV import format conventions
- **Snowball Analytics, Fey, Stripe Dashboard, Linear** — premium fintech UI references

### Tertiary (LOW confidence / needs implementation validation)

- **Valuation bug root cause:** Hypothesized race condition between `warmTickerCache` and RSC render — must be confirmed during Phase 1 implementation
- **Frankfurter rate limit behavior:** Documented as "no rate limit" but not stress-tested for bulk FX lookups — use caching layer as precaution

---

*Research completed: 2026-02-27*
*Ready for roadmap: yes*
