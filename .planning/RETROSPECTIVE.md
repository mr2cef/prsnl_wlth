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

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Days | Parallel Waves |
|-----------|--------|-------|------|----------------|
| v1.0 MVP | 7 | 25 | 4 | Yes (03.1.1 Wave 1) |
| v1.1 Analytics | 7 | 17 | 3 | No (single-plan phases) |

### Recurring Patterns

- Decimal phases used in every milestone so far — reliable pattern for urgent insertions
- TDD for pure domain logic (computeHoldings, computeCashBalance) — zero regressions after wiring
