# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

---

## Milestone: v1.0 — MVP

**Shipped:** 2026-02-25
**Phases:** 7 | **Plans:** 25 | **Commits:** 124
**Timeline:** 2026-02-22 → 2026-02-25 (4 days)

### What Was Built
- Full auth stack: invite-only registration, email/password login, session persistence (Better Auth + Prisma)
- Multi-depot management: create/rename/delete, per-depot public/private visibility
- Depot sharing: read/write access grants to specific users, "Shared with me" section
- Mobile-first responsive UI: dual-nav pattern (desktop sidebar + mobile bottom nav + Sheet hamburger)
- Stock data cache: Yahoo Finance v3, TTL-based caching, nightly refresh job, graceful N/A degradation
- Transactions & P&L: BUY/SELL log, WACB holdings engine (TDD), P&L calculation, transaction history
- Live ticker search: Yahoo Finance typeahead for BUY, holdings-filter for SELL/DIVIDEND
- Cash & dividend transactions: CASH_IN/CASH_OUT/DIVIDEND types, `computeCashBalance`, CASH row in holdings

### What Worked
- **Wave-based parallel execution** — Plans 01 and 02 in the cash/dividend phase ran in parallel (both ~7 min), saving real time
- **TDD for domain logic** — `computeHoldings` and `computeCashBalance` both built test-first; caught edge cases before UI wiring
- **Decimal phase numbering** — Inserting 01.1, 01.2, 03.1, 03.1.1 cleanly without renumbering; zero planning friction
- **Rule 1 auto-fix pattern** — Agents consistently fixed TypeScript cascade errors from schema changes without prompting; reliable
- **Human verification checkpoints** — Each phase ended with a browser test checkpoint; caught real issues before archival

### What Was Inefficient
- **Wave 1 of 03.1.1 touched overlapping files** — Agents 01 (schema) and 02 (domain logic) both fixed the same downstream files (`page.tsx`, `refresh-stock-cache.ts`) — minor duplication. Could have scoped agent 02 to not touch files outside `holdings.ts`
- **Auth URL env var not documented** — Network access from another device failed due to `BETTER_AUTH_URL=localhost`; not obvious from the codebase. Should document in README

### Patterns Established
- `superRefine` for per-type cross-field Zod validation (established in transactions API, carried to form layer)
- Nullable FK fields guarded with `if (ticker)` before DB relations — prevents FK violations on CASH types
- `amount` (UI semantic) → `price` (DB field) mapping for CASH/DIVIDEND types — preserves schema without semantic confusion
- Cash balance derived from transactions, not a separate column — single source of truth
- `useEffect([transactionType, form])` to reset stale RHF values on type change — prevents invalid submissions

### Key Lessons
1. **Nullable schema changes cascade** — Making a field nullable requires auditing every consumer (serialization, refresh jobs, display components). Budget extra time or create a checklist.
2. **Parallel plan execution only works cleanly when file ownership doesn't overlap** — Group plans by file ownership, not just by wave number, to avoid duplicate fixes.
3. **The `BETTER_AUTH_URL` env var controls where auth API calls go** — Must match the hostname the browser uses, not localhost, when testing from a mobile device on the same network.

### Cost Observations
- Model mix: 100% sonnet (executor + verifier)
- Sessions: ~6 conversations
- Notable: parallel Wave 1 execution with 2 agents saved about 7 minutes of wall time on the largest phase

---

## Milestone: v1.1 — Analytics

**Shipped:** 2026-02-27
**Phases:** 7 | **Plans:** 17 | **Feature commits:** 35
**Timeline:** 2026-02-25 → 2026-02-27 (3 days active development)

### What Was Built
- Holdings KPI Display: 5 fundamental KPIs per holding with formatKpi utility and N/A fallback
- Personal Watchlist: CRUD API, multi-tag organization, AND-filter, inline KPIs, AddToWatchlistDialog
- Hybrid Price Caching: SWR-style getCachedQuoteSWR, warmTickerCache, skeleton loading in watchlist + holdings
- DCF Calculator: computeDcf/computeMarginOfSafety with 10 unit tests, dual "API vs Your" display, auto-save
- Performance Graph: On-demand computation from transactions + PriceCache, Recharts chart, KPI cards, time presets
- Dividend Calendar: fetchAndUpsertCalendarEvents, nightly job extension, manual refresh, calendar table UI
- UX Polish: DCF nav entries in sidebar/mobile, watchlist empty state CTA fix

### What Worked
- **Gap closure via audit** — v1.1 audit caught 3 UX gaps (DCF nav, watchlist empty state); Phase 9 closed all in one plan
- **On-demand performance computation** — Eliminated daily snapshot job complexity; compute from transactions + PriceCache on each request
- **TDD for pure functions** — formatKpi (6 tests), computeDcf (10 tests) both caught edge cases before UI wiring
- **SWR caching pattern** — getCachedQuoteSWR with after() for stale refresh eliminated all blocking API calls from page renders

### What Was Inefficient
- **Phase 5 VERIFICATION.md noted empty state issue** — but it wasn't fixed until Phase 9; could have caught in Phase 5 execution
- **Roadmap progress table not auto-updated** — Several phases show "0/TBD" and "Not started" despite being complete; manual tracking lagged

### Patterns Established
- SWR-style caching with `after()` for background refresh — reusable pattern for any cached data source
- Skeleton loading: `kpisLoading && value === null` guard — prevents flash on existing data while showing loading for new entries
- Circular import avoidance: place shared dialog renders in parent client component, not in sibling that exports types
- DCF dual-column pattern: "API Defaults" vs "Your Inputs" — reusable for any comparison display

### Key Lessons
1. **Run milestone audit before closing** — caught real gaps that would have shipped as invisible UX debt
2. **On-demand computation > snapshot jobs** — for small user bases, computing on request is simpler and avoids job management
3. **Batch all DB queries in RSC pages** — single `findMany` with `ticker: { in: tickers }` pattern prevents N+1 queries

### Cost Observations
- Model mix: sonnet (executor + verifier + researcher), inherit (planner)
- Phases executed across ~4 sessions
- Phase 9 (gap closure) planned + executed in single auto-advance pipeline — most efficient phase

---

## Milestone: v2.0 — User Experience

**Shipped:** 2026-02-28
**Phases:** 5 | **Plans:** 13
**Timeline:** 2026-02-28 (1 day — rapid execution)

### What Was Built
- Navigation cleanup: hamburger-only mobile, frosted glass top bar, border accent active state
- Transaction CRUD: edit dialog pre-filled, delete with confirmation, quick-add repeat mode
- Display enhancements: 30-day sparklines on holdings/watchlist, DCF 5×5 sensitivity table
- Portfolio dashboard: total value + P&L, allocation donut chart, depot sparklines, multi-currency grouping
- Bulk data entry: multi-row form, CSV export, CSV import with preview/validation/duplicate detection

### What Worked
- **Rapid single-day execution** — 13 plans across 5 phases in one day; high velocity from established patterns
- **Currency-group aggregation** — Avoided FX complexity by grouping dashboard totals per currency

### What Was Inefficient
- **v2.0 MILESTONES.md entry was blank** — "none recorded" for accomplishments; should have captured inline

### Key Lessons
1. **Capture accomplishments during execution, not after** — milestone archive is only as good as the data captured
2. **Cleanup phase is valuable** — Phase 14 caught residual issues before milestone close

---

## Milestone: v2.1 — Analytics & Polish

**Shipped:** 2026-03-06
**Phases:** 5 | **Plans:** 18 | **Commits:** ~40
**Timeline:** 2026-03-01 → 2026-03-06 (6 days)

### What Was Built
- Shared `format.ts` utility: formatNumber, formatCurrency, formatPercent with thousand separators and compact k/M notation
- Total return calculation: dividends added to capital gain; KPI cards show total return %
- Performance graph overhaul: dynamic Y-axis, stacked gray cash area, market value includes cash balance
- FX conversion: FxRateCache model, Yahoo Finance FX pairs, holdings and dashboard convert to depot base currency
- Stock analysis page: /stocks/[ticker] with 1Y price chart, 9-KPI fundamentals card, DCF calculator, company profile
- Integration cleanup (Phase 18.1): deleted stale /dcf pages, fixed hardcoded USD, consolidated ticker search, removed dead props

### What Worked
- **Milestone audit before completion** — caught 3 integration issues (stale /dcf pages, hardcoded USD, dead prop) and 4 tech debt items; Phase 18.1 closed them all
- **format.ts as shared foundation** — built in Phase 15 plan 01, reused across all subsequent phases (16, 17, 18)
- **FxRateCache as separate model** — clean schema separation from PriceCache; no cross-contamination of stock vs FX data
- **Stock analysis page extending /dcf** — reused existing DCF calculator and PriceCache 1Y data; no duplication

### What Was Inefficient
- **Phase 15 had 6 plans** (3 original + 3 gap closures) — initial verification was too loose; gap closure plans should have been caught earlier
- **SUMMARY.md frontmatter inconsistency** — early phases (15-01 to 15-03) have `## What Was Built` sections; later phases use frontmatter-only format with `one_liner`; extraction tooling failed on the mixed formats
- **STATE.md progress data was stale** — showed 0% and wrong phase throughout; needs better auto-update from plan completions

### Patterns Established
- `formatCurrency(value, currency, { compact })` — shared formatter with optional compact notation
- FX conversion: `getCachedFxRate(from, to)` → `convertAmount(value, fxRate)` — two-step pattern
- Stock analysis page: RSC layout with client sub-components (chart, fundamentals, position card, header actions)
- `useRef` for mutable debounce timer IDs (not `useState`) — prevents stale closure bugs
- CSS oklch variables: `var(--chart-1)` directly in SVG, not `hsl(var(--chart-1))`

### Key Lessons
1. **Run milestone audit early** — the audit caught issues that would have shipped; Phase 18.1 gap closure took only 2 plans
2. **Standardize SUMMARY.md format** — mixed frontmatter vs markdown sections makes tooling extraction fail
3. **FX conversion on current value only** — retroactive FX on historical cost basis is misleading; Transaction.fxRate captures FX at trade time
4. **Delete stale pages early** — next.config.ts redirects are shadowed by existing page.tsx files; old pages must be deleted, not just redirected

### Cost Observations
- Model mix: balanced profile (sonnet executor, sonnet verifier)
- Sessions: ~8 conversations
- Phase 18 was the largest (5 plans, 266 lines on plan 02) — stock analysis page required significant new UI components

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Days | Parallel Waves |
|-----------|--------|-------|------|----------------|
| v1.0 MVP | 7 | 25 | 4 | Yes (03.1.1 Wave 1) |
| v1.1 Analytics | 7 | 17 | 3 | No (single-plan phases) |
| v2.0 User Experience | 5 | 13 | 1 | No |
| v2.1 Analytics & Polish | 5 | 18 | 6 | No |

### Recurring Patterns

- Decimal phases used in every milestone so far — reliable pattern for urgent insertions
- TDD for pure domain logic (computeHoldings, computeCashBalance) — zero regressions after wiring
- Milestone audit → gap closure phase pattern is now standard (v1.1 Phase 9, v2.1 Phase 18.1)
- Shared utility pattern: build once in first phase, consume across all subsequent phases (formatKpi in v1.1, format.ts in v2.1)
- Cleanup phase at end of milestone catches integration issues and tech debt before archival
