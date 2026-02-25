# Project Research Summary

**Project:** Personal Wealth — Depot Manager v1.1 Analytics
**Domain:** Value Investor Portfolio Tracker — KPIs, DCF, Performance Graph, Dividend Calendar, Watchlist
**Researched:** 2026-02-25
**Confidence:** HIGH

## Executive Summary

This is a subsequent milestone research file for an already-shipped v1.0 application (Next.js 16, React 19, Prisma 7, SQLite, shadcn/ui, yahoo-finance2 v3, croner). The v1.1 analytics additions are remarkable for how much is already done at the data layer: every v1.1 feature (`FundamentalsCache`, `DcfOverride`, `WatchlistEntry`, `Tag`, `WatchlistTag`, `Dividend`, `DepotSnapshot`) is already modeled in the Prisma schema. The entire v1.1 gap is at the application layer — pages, components, service extensions, and a nightly job extension.

The recommended approach is a single new runtime dependency (`recharts@^3.7.0` plus `npx shadcn@latest add chart`, which generates no new npm package) and purely additive application code. The build order is driven by dependency depth: KPIs and watchlist are pure display additions with no new infrastructure; DCF is compute-only with no new API calls; dividend calendar requires adding one Yahoo Finance module to the nightly job; performance graph is the most complex, requiring a snapshot writer and nightly job integration before any chart can render. The four established architectural patterns (RSC orchestration with strict boundary serialization, pure functions for financial computation, nightly job as single write path, route handlers only for mutations) must be followed without exception — all five anti-patterns identified in ARCHITECTURE.md represent known failure modes in the existing codebase context.

The top risk is misimplementing the performance graph as on-demand historical price reconstruction, which hits Yahoo Finance rate limits within minutes and produces a broken chart on every page load. The mitigation is already in the schema: use `DepotSnapshot` and write snapshots nightly. The second risk cluster is data quality: null KPI fields rendered as `0` mislead value investors, null FCF rendered as a DCF result destroys user trust, and multi-currency depot values summed without FX conversion produce noisy nonsense graphs. All three have simple, mechanical fixes that must be enforced at the utility-function level before any feature ships.

## Key Findings

### Recommended Stack

The existing v1.0 stack covers almost all v1.1 needs without modification. The only new runtime dependency is `recharts@^3.7.0`, which declares an explicit React 19 peer dependency (`^19.0.0`, confirmed via `npm info recharts peerDependencies`) and is the library underlying shadcn's chart component. The shadcn chart component itself is generated via `npx shadcn@latest add chart` — copy-pasted code, not a locked npm package — and can be patched inline if any recharts v2-era prop names appear in the generated file (shadcn PR #8486 for official recharts v3 was open and unmerged as of 2026-02-25). No other npm additions are needed.

**Core technologies:**
- `recharts@^3.7.0` — two-series area chart for performance graph; React 19 peer dep confirmed via npm registry; 9.5M weekly downloads, actively maintained
- `shadcn chart` component (generated, zero new npm dep) — matches existing design tokens and dark mode CSS variables; thin recharts wrapper
- `yahoo-finance2 v3` (already installed) — add `calendarEvents` quoteSummary module for dividend data; all other KPI and fundamentals modules already active
- `croner` (already installed) — extend existing nightly 02:00 Europe/Berlin job; no new scheduler needed
- Pure TypeScript DCF function (no library) — two-stage Gordon Growth Model in ~15 lines; no math library justified at this scale

### Expected Features

**Must have (table stakes):**
- KPIs per holding row (P/E, P/B, Div Yield, D/E, EV/EBITDA) — data already in `FundamentalsCache`; pure display addition
- Graceful N/A for missing KPIs — null fields must render `"N/A"`, never `0` or blank; test with ALV.DE and 7203.T
- Watchlist with current price and tag filtering — schema complete; tag filter is the primary use case, not decoration
- Dividend calendar showing upcoming dividends per holding — requires adding `calendarEvents` module to nightly job
- Performance graph: invested capital vs. market value over time — `DepotSnapshot` schema exists; snapshot writer is the gap
- DCF intrinsic value calculator with auto-populated inputs and user override save — `DcfOverride` schema exists; compute engine and UI are the gaps
- Margin of safety displayed prominently after DCF — derived calculation; color-coded against intrinsic value

**Should have (differentiators):**
- DCF with two-stage growth and persistent per-user/per-ticker overrides — differentiates from all free trackers; none offer saved DCF assumptions
- KPIs inline on watchlist (not just price) — unusual for free tools; directly serves value investors doing quick scans
- Dividend calendar integrated with current holdings, showing estimated payout (shares held × dividend per share)
- "From API vs Your value" dual display in DCF — shows when user overrides diverge from fresh fundamentals

**Defer to v1.1.x:**
- DCF sensitivity table (3×3 grid at ± growth and discount rates) — high value; build after base DCF is validated
- Watchlist "In Depot" indicator — low priority, low effort
- Multi-currency payout display in dividend calendar (show native currency for now)

**Explicitly out of scope (anti-features):**
- Benchmark comparison in performance graph — TWR complexity; out of scope per PROJECT.md
- Historical KPI charts (P/E over time) — requires daily fundamentals history not available in free tier
- Real-time KPI recalculation — TTL-cached fundamentals are correct for daily-cadence value investing
- Multiple DCF models per ticker (bull/bear/base) — two-stage growth already encodes deceleration
- Push notifications for dividend dates — no delivery mechanism in self-hosted context

### Architecture Approach

The v1.1 integration follows the v1.0 architecture exactly with no new patterns. RSC pages orchestrate all data fetching via Prisma and the service layer, run pure computation, and serialize everything to plain primitives before passing to Client Components. No `Prisma.Decimal` or `BigInt` values cross the RSC/Client boundary. All periodic data refresh flows through the single `refresh-stock-cache.ts` croner job — dividend fetching and snapshot writing are extensions of this job, not separate crons. Route handlers handle only mutations; reads happen in RSC pages. DCF calculation runs client-side on every input change for instant feedback; only the save action round-trips to the server.

**New and modified files:**
1. `lib/dcf.ts` (NEW) — pure `computeDcf()` function, zero I/O; accepts typed params, returns intrinsic value and margin-of-safety thresholds; fully testable without mocking
2. `lib/snapshots.ts` (NEW) — `writeDepotSnapshot(depotId, date)`: loads transactions, runs `computeHoldings()`, reads prices from `PriceCache`, upserts one `DepotSnapshot` row
3. `app/(app)/dcf/[ticker]/page.tsx` + `components/dcf-calculator.tsx` (NEW) — RSC wrapper fetches fundamentals + saved override; Client Component runs live compute and save
4. `app/(app)/dividends/page.tsx` + `components/dividend-calendar.tsx` (NEW) — reads from `Dividend` table populated by nightly job; no live API calls at render time
5. `app/(app)/watchlist/page.tsx` + tag CRUD route handlers (NEW) — full watchlist CRUD; tag filter client-side via URL search params
6. `components/performance-chart.tsx` (NEW) — Client Component with `"use client"` directive; reads serialized `DepotSnapshot[]` props; uses recharts `AreaChart` with `ResponsiveContainer`
7. `jobs/refresh-stock-cache.ts` (MODIFY) — add dividend fetching per ticker in ticker loop; add snapshot writing per depot after ticker loop

### Critical Pitfalls

1. **Performance graph built as on-demand historical reconstruction** — never call `getCachedQuote` or yahoo-finance2 `history()` per holding per date at render time. Always read from `DepotSnapshot` table. Chart has no data until first nightly job run after v1.1 ships — this is correct, not a bug. Show "History starts accumulating from today" placeholder.

2. **KPI null fields rendered as 0** — `?? 0` or `?? '0.00'` as a fallback for Decimal fields is the bug. A P/E of 0 implies infinite earnings per dollar of stock price and actively misleads value investors. Write a single `formatKpi(value: Prisma.Decimal | null, decimals: number): string` utility returning `'N/A'` for null; use it everywhere without exception.

3. **DCF null FCF treated as zero or silently omitted** — null `freeCashFlow` must produce a "Data unavailable — enter manually to calculate" state, not a $0 intrinsic value. Always display all input assumptions alongside every DCF output, showing "From API" vs. "Your value" side by side with a "Reset to latest data" button.

4. **Multi-currency snapshot without FX conversion** — snapshot job must look up `PriceCache.currency` per holding and convert to the depot's display currency before summing. Summing EUR + USD prices produces a meaningless value that spikes on FX moves. If FX data is unavailable for a pair, omit that holding from the snapshot with a logged warning.

5. **Watchlist page triggering N parallel API calls** — do not call `getCachedFundamentals()` in a `Promise.all()` over all watchlist entries at page render. Read all `FundamentalsCache` rows for watchlist tickers in a single Prisma query; serve stale data from cache; defer refresh to the nightly job. A watchlist page render must never trigger live API calls.

6. **Chart component placed in Server Component** — recharts uses `ResizeObserver` and other browser APIs and cannot render in RSC. Chart component must have `"use client"`. Snapshot data (`Prisma.Decimal`) must be serialized to `number` before crossing the RSC boundary — same pattern as existing depot page.

7. **Snapshot job scheduled with relative interval** — schedule at a fixed UTC time after all major markets close: `"0 23 * * *"` (23:00 UTC). Relative intervals capture intraday prices; the graph will show noise rather than settled daily values.

## Implications for Roadmap

Based on dependency depth and infrastructure requirements, five phases are recommended in strict dependency order:

### Phase 1: KPIs in Holdings Table
**Rationale:** Zero new infrastructure. `FundamentalsCache` is already populated by v1.0. This is a 2-file change (depot page + holdings-table component). Building KPIs first validates data quality and establishes the `formatKpi()` utility before DCF and watchlist KPIs depend on the same data and the same null-handling convention.
**Delivers:** P/E, P/B, Div Yield, D/E, EV/EBITDA columns in holdings table with N/A fallback; tooltip explanations on KPI column headers; P/E and Div Yield in the compact table, full set in expanded row or detail view
**Addresses:** KPIs per holding (table stakes), N/A graceful handling (table stakes)
**Avoids:** Pitfall 2 — enforced by the `formatKpi()` utility established in this phase; tested with ALV.DE and 7203.T before marking complete

### Phase 2: Watchlist with Multi-Tag
**Rationale:** Self-contained CRUD with no new API calls or job changes. Validates `WatchlistEntry`, `Tag`, and `WatchlistTag` schema plumbing end-to-end. Nightly job already refreshes watchlist tickers. KPI columns on the watchlist reuse the `formatKpi()` utility from Phase 1 — Phase 1 must come first for this reason.
**Delivers:** `/watchlist` page with add/remove via TickerSearchInput, tag CRUD (inline, with autocomplete from existing user tags), tag filter chips via URL search params, price and KPI columns (P/E, Div Yield minimum), notes field in expanded row
**Addresses:** Watchlist (table stakes), watchlist KPIs (differentiator)
**Avoids:** Pitfall 5 (API burst on watchlist) — single Prisma batch read for all fundamentals; Pitfall 10 (tag cross-user contamination) — session-scoped userId in all server actions; tag userId never accepted from request body

### Phase 3: DCF Calculator
**Rationale:** Depends on confirmed KPI data quality from Phase 1. No new dependencies, no job changes — new pure function + page + route handler. The most complex UI of v1.1 but entirely self-contained from infrastructure. Two-stage DCF with persistent user overrides is the key differentiator of the product.
**Delivers:** `/dcf/[ticker]` page with auto-populated inputs from `FundamentalsCache`, live client-side recalculation on every input change, explicit save button, intrinsic value and margin of safety display, "data unavailable" state for null FCF, "From API vs Your value" dual display, "Reset to latest data" button; `lib/dcf.ts` pure function
**Addresses:** DCF calculator (table stakes + primary differentiator), margin of safety display (table stakes)
**Avoids:** Pitfall 3 (null FCF as zero), Pitfall 7 (stale override without API comparison); DCF calculator page linked from holding rows in HoldingsTable and from watchlist entries

### Phase 4: Performance Graph
**Rationale:** Highest infrastructure complexity. Requires writing `lib/snapshots.ts`, extending the nightly croner job to write snapshots, and installing recharts. The chart has no data until the first nightly run after this phase ships — build the snapshot writer and job extension first, verify data accumulates correctly for at least one day, then build the chart component. FX conversion for multi-currency depots must be designed into the snapshot writer from the start, not retrofitted.
**Delivers:** `lib/snapshots.ts` with `writeDepotSnapshot()` including FX conversion logic; nightly croner job extension (`"0 23 * * *"` fixed UTC schedule); `PerformanceChart` client component (recharts `AreaChart`, two series, time range selector 1M/3M/6M/1Y/All); "History starts accumulating from today" empty state; `ResponsiveContainer` with CSS variable theming for dark mode
**Addresses:** Performance graph (table stakes + differentiator)
**Avoids:** Pitfall 1 (on-demand reconstruction), Pitfall 4 (multi-currency without FX), Pitfall 6 (chart in RSC), Pitfall 8 (recharts v3 boundary / dark mode), Pitfall 9 (intraday snapshot timing)

### Phase 5: Dividend Calendar
**Rationale:** Shares nightly job extension pattern with Phase 4. Building after Phase 4 means the job extension model is established. Requires adding the `calendarEvents` Yahoo Finance module — one new provider method, one new cache write helper, then a read-only RSC page.
**Delivers:** `lib/stock/yahoo-provider.ts` `getDividends()` method using `calendarEvents` + `summaryDetail` modules; `lib/stock/cache.ts` `writeDividends()` helper; nightly job extension fetching dividends per ticker in the ticker loop; `/dividends` RSC page showing upcoming dividends per holding (ex-date, pay-date, estimated payout); visual distinction between received (`source = "received"`) and announced (`source = "announced"`) with explicit labels; graceful omission for tickers with no calendar data
**Addresses:** Dividend calendar (table stakes)
**Avoids:** Pitfall 3 (conflating received/announced dividends) — always filter `Dividend` table by `source`; null `payDate` not rendered as a date; no "announced" amounts counted in realized income totals

### Phase Ordering Rationale

- Phases 1 and 2 have zero new infrastructure and can share a sprint. Phase 1 strictly precedes Phase 2 because the `formatKpi()` utility established in Phase 1 is reused immediately in Phase 2's watchlist KPI columns.
- Phase 3 (DCF) depends on Phase 1's data quality validation but not on Phase 2 (watchlist). It could be built in parallel with Phase 2 given enough bandwidth — Phase 1 must come first regardless.
- Phase 4 (performance graph) is deliberately placed after Phase 3 because it requires the most new infrastructure (snapshot writer, job extension, new npm dependency) and the chart has a mandatory dead period (one nightly cycle) between snapshot writer deployment and visible chart data.
- Phase 5 (dividend calendar) shares job extension patterns with Phase 4 and is deferred until after Phase 4 because the croner job extension model is established there. The two job extensions (snapshot writing and dividend fetching) should be considered together in Phase 4 planning.

### Research Flags

Phases likely needing `/gsd:research-phase` deeper research during planning:
- **Phase 4 (Performance Graph):** FX rate fetching via Yahoo Finance for multi-currency conversion in the snapshot writer is not yet implemented in the codebase. The approach (fetching `EURUSD=X`-style tickers via `getCachedQuote`) is standard but needs implementation verification. The shadcn `chart.tsx` generated file may require inline patching for recharts v3 compatibility (PR #8486 open as of 2026-02-25).
- **Phase 5 (Dividend Calendar):** yahoo-finance2 `calendarEvents` module behavior for non-US stocks is MEDIUM confidence. The module is confirmed available in v3 but coverage for European and Asian stocks needs runtime verification before the calendar can be considered reliable for non-US holdings.

Phases with standard patterns (skip research-phase):
- **Phase 1 (KPIs):** Pure display addition to existing components; data already cached; null-handling pattern established in existing codebase.
- **Phase 2 (Watchlist):** Standard CRUD route handlers + RSC page + junction table reads; schema complete; nightly job already handles ticker refresh with no modification.
- **Phase 3 (DCF):** Two-stage DCF formula is textbook-standard; `DcfOverride` schema is complete; RSC + Client Component pattern is established; pure function pattern proven by `lib/__tests__/holdings.test.ts`.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Existing stack verified from `package.json`; recharts React 19 peer dep confirmed via npm registry; only one new npm dependency required |
| Features | HIGH | Schema ground truth from `prisma/schema.prisma`; financial domain conventions are stable; anti-features clearly reasoned with alternatives |
| Architecture | HIGH | Derived entirely from direct codebase inspection; all patterns confirmed in existing production code; no novel patterns introduced |
| Pitfalls | HIGH (architectural) / MEDIUM (API behavior) | Architectural pitfalls HIGH confidence from code analysis; yahoo-finance2 v3 API field behavior for non-US stocks MEDIUM — verify at implementation time |

**Overall confidence:** HIGH

### Gaps to Address

- **FX rate fetching for multi-currency snapshot conversion:** The approach is clear (use `getCachedQuote` for FX tickers like `EURUSD=X`) but not yet implemented anywhere in the codebase. Verify during Phase 4 planning that `PriceCache` correctly stores FX rates when requested via the existing cache-first service. If `PriceCache.currency` is unavailable for a holding, the snapshot must omit that holding rather than sum in the wrong currency.

- **yahoo-finance2 `calendarEvents` coverage for non-US stocks:** Confirmed available in v3 but underlying Yahoo Finance data for European (e.g., ALV.DE, BASF.DE) and Asian (e.g., 7203.T) stocks is often sparse or delayed. Design the dividend calendar to omit tickers with no calendar data gracefully — no empty rows, no error states. Verify behavior during Phase 5 implementation before marking the feature complete.

- **shadcn `chart.tsx` recharts v3 compatibility:** shadcn PR #8486 (official recharts v3 upgrade) was open and unmerged as of 2026-02-25. The generated `chart.tsx` may use recharts v2 prop names. Since it is copy-pasted code (not a locked package), patch inline as needed. Risk is low but must be verified immediately on `npx shadcn@latest add chart` during Phase 4.

- **Performance graph empty state period:** New depots will have zero snapshots until the nightly job runs. This is expected and correct behavior — not a bug. The "History starts accumulating from today" empty state must be designed and tested before the chart component ships, or the chart will appear broken on first use.

## Sources

### Primary (HIGH confidence)
- `prisma/schema.prisma` — confirms all v1.1 tables and fields exist; ground truth for data model
- `src/lib/holdings.ts` — confirms `computeHoldings()` and `computeCashBalance()` pure function pattern
- `src/lib/stock/service.ts`, `cache.ts`, `provider.ts` — confirms cache-first service layer and provider interface
- `src/app/(app)/depots/[id]/page.tsx` — confirms RSC orchestration and boundary serialization pattern
- `src/components/holdings-table.tsx` — confirms client component pattern and HoldingRow interface
- `src/jobs/refresh-stock-cache.ts` — confirms croner job structure and rate-limiting (1500ms) pattern
- `src/instrumentation.ts` — confirms croner registration at app startup via Next.js instrumentation hook
- `package.json` — confirms all existing dependency versions
- `npm info recharts peerDependencies` — recharts 3.7.0 declares `react: "^19.0.0"` peer dep (confirmed)
- [github.com/recharts/recharts](https://github.com/recharts/recharts) — 3.7.0 released Jan 2026; React 19 explicit support
- [github.com/gadicc/yahoo-finance2](https://github.com/gadicc/yahoo-finance2) — v3.13.1 released 2026-02-25; `calendarEvents`, `summaryDetail`, `defaultKeyStatistics`, `financialData` modules confirmed

### Secondary (MEDIUM confidence)
- [github.com/shadcn-ui/ui/pull/8486](https://github.com/shadcn-ui/ui/pull/8486) — shadcn recharts v3 upgrade PR; open and unmerged as of 2026-02-25
- [npmtrends.com recharts vs competitors](https://npmtrends.com/@tremor/react-vs-chart.js-vs-d3-vs-echarts-vs-plotly.js-vs-recharts) — recharts download volume comparison
- [Portfolio Performance open-source tool](https://help.portfolio-performance.info/en/reference/view/reports/performance/performance-chart/) — invested capital vs. market value chart pattern reference
- yahoo-finance2 v3 `calendarEvents` module non-US stock coverage — MEDIUM confidence; verify at Phase 5 implementation time
- GuruFocus, Alpha Spread DCF calculators — UX reference for DCF input/output presentation

### Tertiary (LOW confidence)
- DivTracker, getquin, DivvyDiary — dividend tracker UX patterns via domain knowledge and web search
- Competitor feature analysis (Yahoo Finance Portfolio, Portfolio Performance open-source) — MEDIUM confidence based on domain knowledge

---
*Research completed: 2026-02-25*
*Ready for roadmap: yes*
