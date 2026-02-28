# Project Research Summary

**Project:** Depot Manager — v2.1 Analytics & Polish
**Domain:** Value Investor Personal Portfolio Tracker (Next.js / Prisma / SQLite)
**Researched:** 2026-02-28
**Confidence:** HIGH

## Executive Summary

Depot Manager v2.1 is a targeted analytics and polish milestone built entirely on the existing installed stack — no new npm packages are required. Every feature (total return with dividends, multicurrency FX conversion, stock analysis page, thousand separators, performance graph improvements, and UI polish) is achievable through existing library APIs: `yahoo-finance2` v3.13.0, `recharts` 2.15.4, `Intl.NumberFormat` (native), and the existing Prisma/SQLite schema. The only structural addition is a single new Prisma model (`FxRateCache`) requiring one database migration. This is the lowest-overhead milestone possible for the value delivered.

The recommended build sequence is strict dependency order: formatting utilities first (every other feature touches display), then pure analytics logic (dividends, Y-axis), then performance graph extensions, then the schema-requiring FX feature (highest risk), and finally the stock analysis page (reuses all prior groundwork). This sequence ensures each phase builds on a stable foundation and minimizes regression risk. The formatting phase in particular must precede everything else — applying thousand separators to already-formatted strings that downstream code passes through `parseFloat()` is a silent data corruption pitfall confirmed by direct codebase inspection.

The primary risks are: (1) dividends being double-counted in total return due to overlapping accumulation paths in `holdings.ts` and `performance.ts`; (2) the FX feature inheriting silently wrong `fxRate = 1` values on all pre-v2.1 transactions (confirmed at `transactions/route.ts` line 167); and (3) the Recharts Y-axis being flattened when the cash area series (small values) is added to the same chart as the portfolio value series (large values). All three are well-understood, tied to specific file locations, and have clear prevention strategies.

## Key Findings

### Recommended Stack

The existing stack handles every v2.1 feature without additions. All capabilities are in already-installed packages at already-validated versions.

**Core technologies (no changes from v2.0):**
- `yahoo-finance2` v3.13.0 — FX pair quotes via `yf.quote('EURUSD=X')`, price history via `yf.chart()`, company info via `yf.quoteSummary({ modules: ['assetProfile'] })`, news via `yf.search()`
- `recharts` 2.15.4 — dynamic Y-axis via explicit computed domain, cash area via `<Area>`, time-preset filtering client-side
- `Intl.NumberFormat` (native V8/browser) — thousand separators; zero bundle cost; hardcode `en-US` locale for consistent server/client rendering
- `Prisma.Decimal` — existing arithmetic pattern in `holdings.ts` and `performance.ts`; extend in place
- `date-fns` v4 — `subYears()` for rolling 1-year price history windows

**Single new addition:**
- `FxRateCache` Prisma model (schema change only): `(fromCurrency, toCurrency, date, rate)` composite PK — isolates FX data from `PriceCache` stock data; requires one `prisma migrate dev`

**Explicitly excluded:** `lightweight-charts` (40 kB for candlesticks not needed by value investors), `numeral.js` / `accounting.js` (both unmaintained), `swr` / `@tanstack/react-query` (existing SWR pattern covers all cases), any paid news or FX API (free-tier only constraint).

### Expected Features

**Must have (table stakes) — P1:**
- Thousand separators on all financial numbers — every screen is affected; absence signals a raw database dump
- Total return with dividends included — most common complaint about basic trackers; fixes systematically pessimistic ROI display
- Dynamic Y-axis on performance graph — fixed-axis compresses movements into visual noise
- Stock analysis page — primary value-investor research destination combining price chart, fundamentals, and DCF
- Multicurrency FX conversion to depot base currency — unifies fragmented per-currency totals into one actionable number

**Should have (polish) — P2:**
- Performance graph cash area showing idle cash vs. invested capital
- Performance graph market value includes cash balance (true depot value)
- Visual distinction for shared/public depot cards
- Bulk entry dialog wider on desktop; bulk buttons hidden on mobile
- Dead code deletion (`watchlist-actions.tsx`)
- Database migration documentation update

**Defer (confirmed out of scope):**
- Time-weighted return (TWR) with sub-period chaining — overkill for personal tracker; simple total return answers the user's actual question
- Historical FX conversion on dividend calendar — no reliable free source for historical FX at ex-date; applying today's rate introduces phantom gains
- Multiple DCF models per ticker — existing 5×5 sensitivity table covers scenario range
- Benchmark comparison on performance graph — TWR vs. MWR mismatch makes comparisons misleading
- Historical KPI charts — requires new daily snapshot table and job; significant infrastructure for an edge-case feature

### Architecture Approach

v2.1 is an incremental extension of the established v2.0 architecture: Next.js App Router RSC pages fetch data server-side, serialize `Prisma.Decimal` to strings before the RSC→Client boundary, and pass clean plain objects to client components for Recharts rendering. The existing pattern must not be broken. Four new files are created, one Prisma model is added, approximately 12 existing files are modified, and one file is deleted.

**New files:**
1. `src/lib/format-number.ts` — central number formatter with `formatNumber()` / `formatCurrency()`; all financial displays import this
2. `src/lib/stock/fx.ts` — `getFxRate()` fetches Yahoo FX pair quotes, reads/writes `FxRateCache`; called on transaction POST
3. `src/app/(app)/stocks/[ticker]/page.tsx` — new RSC page: stock analysis hub with price chart, fundamentals, DCF link
4. `src/components/stock-analysis-client.tsx` — client component: 1yr Recharts area chart, time presets (client-side filter), fundamentals KPI cards

**Key modifications:**
- `src/lib/holdings.ts` — add `computeDividendReturn()` and `computeTotalReturn()` pure functions; no I/O
- `src/lib/performance.ts` — extend `ChartPoint` with optional `cashBalance?`; track running cash in replay loop
- `src/lib/format-kpi.ts` — delegate to `formatNumber()` for consistent output
- `prisma/schema.prisma` — add `FxRateCache` model
- All financial display components — apply `formatNumber()` at terminal render layer

**Constraints to preserve:**
- `Prisma.Decimal` and `BigInt` never cross the RSC→Client boundary — serialize to string/number first
- No async calls inside `computePerformanceTimeline()` replay loop — pre-fetch all FX rates as a batch
- Batch DB reads always — `findMany({ where: { ticker: { in: tickers } } })` then build a Map; never N+1
- FX rate fetch may fail — always default `?? 1`; never block transaction save on FX lookup failure

### Critical Pitfalls

1. **Dividends double-counted in total return** — `computeCashBalance()` in `holdings.ts` already accumulates DIVIDEND transactions into cash balance. Adding a second accumulator in the performance timeline counts the same dividend twice. Prevention: define one canonical `computeDividendReturn()` pure function and use it everywhere. Unit test: 1 BUY + 1 DIVIDEND with unchanged price must show total return equal to dividend yield, not 2× dividend yield.

2. **Silent `fxRate = 1` on all pre-v2.1 transactions** — confirmed in `src/app/api/depots/[id]/transactions/route.ts` line 167: `// hardcoded for Phase 3; field exists for future use`. When FX-aware calculations read this field, historical data produces wrong base-currency totals silently. Prevention: add a user-facing disclaimer on the performance graph for pre-v2.1 foreign-currency transactions; never auto-backfill historical rates using a live spot rate (wrong by definition for past dates).

3. **`formatKpi` arithmetic breakage from thousand separators** — confirmed in `src/components/holdings-table.tsx` line 143: `parseFloat(row.dividendYield) * 100`. If separators are added to `formatKpi` output, passing formatted strings to `parseFloat()` produces silently wrong values. Prevention: never change `formatKpi` output format; build a separate `formatNumber()` display utility applied only at terminal JSX render steps.

4. **Recharts Y-axis flattened by small-value cash area series** — known Recharts issue #776. When a small-value series (cash €500) is added alongside a large-value chart (portfolio €50,000), Recharts' auto-domain is pulled toward zero, compressing all portfolio movement into a flat line. Prevention: compute explicit Y-axis domain from primary series only (`marketValue` and `investedCapital`); use `useMemo`.

5. **Stock analysis page duplicating DCF page logic** — building `/stocks/[ticker]` as an independent copy of `/dcf/[ticker]` causes divergence over time. Prevention: establish route hierarchy first (canonical page at `/stocks/[ticker]`, `DcfCalculator` embedded as a component), update all navigation links in one pass, enforce single `DcfCalculator` import location.

## Implications for Roadmap

Based on the dependency graph across all four research files, five phases with clear tier ordering are recommended:

### Phase 1: Formatting Foundation

**Rationale:** Every other v2.1 feature touches financial display. Building the formatter first means all new display code uses it from inception — no second-pass cleanup. This also resolves the `formatKpi` / `parseFloat` pitfall before any other phase can trigger it. Polish items with no dependencies (bulk entry UX, dead code cleanup) ship here to close them out quickly.
**Delivers:** `format-number.ts` utility; thousand separators applied app-wide; `formatKpi` updated; dead code deletion; database migration docs; bulk entry dialog width and mobile button visibility fix.
**Features from FEATURES.md:** Thousand separators (P1), bulk entry UX (P2), dead code cleanup (P2), migration docs (P2).
**Avoids pitfall:** `formatKpi` arithmetic breakage — audit all `parseFloat` call sites before changing any formatting; apply separators only at terminal render layer.
**Research flag:** Skip — `Intl.NumberFormat` is MDN-documented; component sweep is mechanical.

### Phase 2: Analytics Additions (Pure Logic, No Schema Change)

**Rationale:** Total return with dividends and dynamic Y-axis are pure logic changes with no database or schema dependencies. Shared/public depot visual is a pure CSS change. These can all land together as a low-risk analytical layer that closes the biggest user-visible gaps.
**Delivers:** `computeDividendReturn()` + `computeTotalReturn()` in `holdings.ts`; Total Return (incl. dividends) KPI card on depot and portfolio; dynamic Y-axis Recharts prop; shared/public depot visual distinction on `DepotCard`.
**Features from FEATURES.md:** Total return with dividends (P1), dynamic Y-axis (P1), depot visual distinction (P2).
**Avoids pitfalls:** Dividend double-count — add unit test before wiring to UI; CAGR short-preset mislead — pass full dataset to KPI cards for cumulative dividend total, not just the visible filtered slice.
**Research flag:** Skip — pure TypeScript arithmetic on existing data; no novel integration.

### Phase 3: Performance Graph Enhancement

**Rationale:** The cash area feature extends `ChartPoint` with an optional field (backward-compatible) and modifies the `computePerformanceTimeline` replay loop. It must follow Phase 1 (needs `formatNumber()` for Y-axis tick formatter) and benefits from Phase 2's Y-axis domain thinking. Isolated from schema changes.
**Delivers:** `cashBalance?` added to `ChartPoint`; running cash accumulator in performance replay loop covering all 5 transaction types; cash area rendered in `DepotPerformanceChart` with explicit Y-axis domain; market value line represents true depot value (stock equity + cash balance).
**Features from FEATURES.md:** Performance graph cash area (P2), performance graph market value includes cash (P2).
**Avoids pitfall:** Y-axis scale destroyed by low-value cash area — compute explicit domain from primary series only; test with cash < 5% of portfolio value.
**Research flag:** Skip — Recharts `Area` + explicit `YAxis domain` is well-documented; domain computation is explicit arithmetic.

### Phase 4: Multicurrency FX

**Rationale:** This is the only phase requiring a Prisma schema migration and is therefore the highest-risk phase. Isolating it after pure-logic phases means the migration runs on a stable codebase. The data quality decision for `fxRate = 1` historical rows must be the very first step in this phase — before writing any calculation code.
**Delivers:** `FxRateCache` Prisma model + migration; `src/lib/stock/fx.ts` with `getFxRate()`; auto-populate `fxRate` on transaction POST when currencies differ; FX-converted market values in depot summary and portfolio dashboard; user-facing disclaimer for pre-v2.1 foreign-currency transaction data quality.
**Features from FEATURES.md:** Multicurrency FX conversion (P1).
**Avoids pitfalls:** Silent `fxRate = 1` inheritance — never silently backfill; add disclaimer; historical FX unreliable from Yahoo — user-entered rate with live spot pre-fill, not auto-backfill; mixed-currency market value sum in `computePerformanceTimeline` — multiply by `txn.fxRate` per holding; never block transaction save on FX lookup failure — always `?? 1`.
**Research flag:** Warrants extra caution during planning. SQLite migration in production needs a documented rollback strategy. Validate `yf.quote('EURUSD=X')` behavior for all currency pairs in `exchange-currency.ts`. Resolve product decision on `fxRate = 1` data quality (disclaimer vs. user-correction UX) before writing implementation code.

### Phase 5: Stock Analysis Page

**Rationale:** The stock analysis page reuses all prior groundwork — `PriceCache` data, `FundamentalsCache`, `formatNumber()` utility, and the existing `DcfCalculator` component. No schema changes needed. The route architecture decision (canonical URL, DCF page relationship) must be made before writing any page code.
**Delivers:** New RSC page at `src/app/(app)/stocks/[ticker]/page.tsx`; `StockAnalysisClient` with 1-year Recharts price chart and time presets (client-side filtering — no API calls for range changes); fundamentals KPI cards; "Open DCF Calculator" link; updated ticker links in holdings table and watchlist table.
**Features from FEATURES.md:** Stock analysis page (P1).
**Avoids pitfalls:** DCF logic duplication — define route hierarchy first; enforce one `DcfCalculator` import location; update all navigation links in one pass. No personal position data in ticker response (security boundary). News section is optional — validate `yf.search()` freshness before committing to UI.
**Research flag:** Skip for standard page scaffolding. Validate `yf.search()` news reliability for non-US tickers before shipping news section — low confidence source; omit gracefully if empty.

### Phase Ordering Rationale

- Phases 1-3 have no schema dependencies and build in strict data-flow order: formatter → analytics logic → chart extension.
- Phase 4 (schema migration) is isolated after pure-logic phases to reduce blast radius of migration issues on otherwise-stable code.
- Phase 5 depends on `formatNumber()` (Phase 1) and is architecturally independent — could run in parallel with Phase 4 by separate contributors if needed.
- All confirmed anti-features (TWR, real-time FX streaming, historical KPI charts, multiple DCF models, benchmark comparison) are explicitly excluded from all phases.

### Research Flags

Phases needing extra caution during planning:
- **Phase 4 (Multicurrency FX):** Requires a product decision on `fxRate = 1` historical data before implementation. Validate Yahoo FX pair ticker coverage for all currencies in `exchange-currency.ts`. Document migration rollback strategy. This is the only phase that changes the database schema.

Phases with standard, well-documented patterns (skip research-phase):
- **Phase 1 (Formatting Foundation):** `Intl.NumberFormat` is MDN-documented; component sweep is mechanical.
- **Phase 2 (Analytics Additions):** Pure TypeScript arithmetic on existing data; formulas are standard finance definitions.
- **Phase 3 (Performance Graph):** Recharts `Area` + explicit `YAxis domain` follows documented library patterns.
- **Phase 5 (Stock Analysis Page):** RSC page scaffolding follows the existing `depots/[id]/page.tsx` pattern exactly.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | No new packages; all APIs verified via library source inspection and official docs; version compatibility matrix confirmed |
| Features | HIGH | Based on direct codebase read of all affected files; feature boundaries clearly defined; dependency graph explicitly traced |
| Architecture | HIGH | Based entirely on direct codebase inspection; build order derived from confirmed dependency graph; specific file and line references throughout |
| Pitfalls | HIGH | All critical pitfalls traced to specific file and line numbers in the existing codebase; no speculative warnings |

**Overall confidence: HIGH**

### Gaps to Address

- **`yf.search()` news reliability:** Confirmed via secondary source only (not direct file read). Low confidence on news freshness and availability for non-US/small-cap tickers. Resolution: validate in Phase 5 before committing news section to UI; implement as optional section with graceful omission when result is empty.

- **`fxRate = 1` data quality product decision:** A product decision is needed before Phase 4 begins: add a disclaimer to the UI, or provide a transaction-edit path for users to correct historical FX rates. This is a planning decision, not an implementation decision.

- **Yahoo FX pair currency coverage:** `exchange-currency.ts` maps Yahoo exchange codes to ISO 4217. Verify that all mapped currencies are queryable via `yf.quote('EURUSD=X')` pattern. ECB publishes ~32 currencies; sufficient for most use cases but exotic pairs may return null — confirm graceful fallback to `fxRate = 1` handles these silently.

- **SQLite migration rollback:** The `FxRateCache` migration is additive (new table only) and low-risk, but a rollback procedure should be documented before Phase 4 executes in production.

## Sources

### Primary (HIGH confidence)
- Direct codebase inspection: `src/lib/performance.ts` — `ChartPoint` interface, replay loop structure, `fxRate` usage at line 165, multicurrency TODO at line 110
- Direct codebase inspection: `src/lib/holdings.ts` — WACB engine, `computeCashBalance`, DIVIDEND accumulation at line 146
- Direct codebase inspection: `src/lib/format-kpi.ts` — current `toFixed` pattern; no thousand separators
- Direct codebase inspection: `src/lib/stock/yahoo-provider.ts` — `yf.quote()` and `yf.quoteSummary()` call patterns
- Direct codebase inspection: `src/lib/stock/exchange-currency.ts` — exchange to ISO 4217 currency mapping
- Direct codebase inspection: `prisma/schema.prisma` — `Transaction.fxRate Decimal @default(1)`, `Transaction.currency`, `Depot.currency`, `FundamentalsCache` fields
- Direct codebase inspection: `src/app/api/depots/[id]/transactions/route.ts` — `fxRate: new Prisma.Decimal(1)` hardcoded at line 167
- Direct codebase inspection: `src/components/holdings-table.tsx` — `parseFloat(row.dividendYield) * 100` at line 143
- Direct codebase inspection: `src/components/depot-kpi-cards.tsx` — CAGR calculation uses `data[0].date` (breaks on filtered presets)
- Direct codebase inspection: `src/app/(app)/dcf/[ticker]/page.tsx` — RSC data pattern for ticker pages (template for stock analysis page)
- [github.com/gadicc/yahoo-finance2 — chart.ts](https://github.com/gadicc/yahoo-finance2/blob/dev/src/modules/chart.ts) — `chart()` params and return type
- [github.com/gadicc/yahoo-finance2 — quoteSummary-iface.ts](https://github.com/gadicc/yahoo-finance2/blob/dev/src/modules/quoteSummary-iface.ts) — `assetProfile.longBusinessSummary` confirmed
- [frankfurter.dev](https://frankfurter.dev) — endpoints, ~32 currencies, no API key, no rate limit confirmed
- [recharts.github.io/en-US/api/YAxis](https://recharts.github.io/en-US/api/YAxis/) — `domain` prop documented
- [developer.mozilla.org — Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — options and behavior confirmed
- [npmjs.com/package/yahoo-finance2](https://www.npmjs.com/package/yahoo-finance2) — v3.13.0 confirmed latest

### Secondary (MEDIUM confidence)
- yahoo-finance2 search module source inspection — `news[]` array in search result confirmed via secondary source description
- [Yahoo Finance EUR/USD live rate](https://finance.yahoo.com/quote/EURUSD=X/) — confirms FX pair ticker format is active
- [Recharts YAxis auto-domain issue #776](https://github.com/recharts/recharts/issues/776) — known behavior confirmed
- [allinvestview.com — multicurrency portfolio guide](https://www.allinvestview.com/articles/multi-currency-portfolio-guide/) — FX conversion patterns
- [allinvestview.com — portfolio returns guide](https://www.allinvestview.com/articles/portfolio-returns-guide/) — simple total return appropriate for personal investors
- [sharesight.com — TWR vs MWR](https://www.sharesight.com/blog/time-weighted-vs-money-weighted-rates-of-return/) — confirms TWR complexity is out of scope for personal trackers

### Tertiary (LOW confidence / needs validation)
- `yf.search()` news freshness for non-US tickers — not directly verified; validate before shipping news section in Phase 5
- `yf.historical('EURUSD=X', ...)` reliability for historical FX — not reliably documented; explicitly excluded from implementation plan

---
*Research completed: 2026-02-28*
*Ready for roadmap: yes*
