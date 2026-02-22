# Project Research Summary

**Project:** Depot Manager — Self-Hosted Value Investor Portfolio Tracker
**Domain:** Personal finance / portfolio tracking web application
**Researched:** 2026-02-22
**Confidence:** MEDIUM — all four research streams used training knowledge (cutoff August 2025); no live web search was available. Findings are solid for architecture and financial domain knowledge, but version numbers and API behaviors must be verified before implementation.

## Executive Summary

Depot Manager is a self-hosted, dark-mode web application for a small trusted group of value investors. The expert approach for this domain is a Python FastAPI backend (owning all business logic and financial data fetching) paired with a Next.js/React frontend, with SQLite as the database and yfinance as the primary free stock data source. This two-service architecture — a Node.js frontend/API layer plus a Python sidecar for stock data — cleanly separates the TypeScript UI ecosystem from the Python financial data ecosystem without the overhead of microservices. A Docker Compose deployment on a single VPS covers the entire infrastructure requirement.

The recommended build sequence flows from a hard dependency graph: authentication gates everything, the transaction log gates P&L and portfolio views, the stock data caching layer gates KPI display and DCF calculations, and the performance graph must wait until both the transaction log and price history cache exist. Two features dominate complexity: the performance graph (requires historical price data joined against a replayed transaction log, best solved with daily snapshots rather than on-demand reconstruction) and the DCF calculator (requires reliable free cash flow data from yfinance and a carefully designed user-override system). All other features follow well-documented patterns with predictable implementation effort.

The dominant risk for this project is over-reliance on unofficial financial data APIs. yfinance is a reverse-engineered Yahoo Finance scraper that has broken twice in recent years; it must be treated as an unreliable external dependency behind an abstraction layer with aggressive database caching. A secondary structural risk is currency handling: the application tracks stocks across multiple global exchanges (EUR, USD, GBP, CHF, JPY), and failing to model transaction currency from day one produces a schema that is extremely painful to retrofit. Both risks have clear mitigations and must be addressed in the schema and API integration phases before any financial calculations are built.

---

## Key Findings

### Recommended Stack

The application uses two runtimes: Node.js (Next.js 14.x with App Router, TypeScript, Tailwind CSS, shadcn/ui) for the frontend and API coordination layer, and Python 3.11+ (FastAPI, yfinance, APScheduler) as a sidecar service for stock data fetching and financial calculations. SQLite via Prisma (Node side) or SQLAlchemy (Python side) is the right database for this scale — zero admin, single file, no separate DB process. The Python sidecar is the architectural novelty: it exists because yfinance only runs in Python, and isolating it as a sidecar keeps Node.js dependency hygiene clean.

For authentication, NextAuth.js v4 (stable) is recommended over the still-transitioning v5/Auth.js; do not hand-roll session management under any circumstances. For the frontend, shadcn/ui with Tailwind's `darkMode: 'class'` delivers the dark-mode card UI with minimal custom CSS. Recharts (v2.x) handles performance charts. Tanstack Query v5 manages client-side data fetching and caching. All version selections should be validated at project start — several libraries (Auth.js v5, Recharts v3, Tailwind v4) were in active transition as of August 2025 and may have stabilized by now.

**Core technologies:**
- Next.js 14.x (App Router): Full-stack framework — unified frontend + API routes, single deployment unit, RSC for efficient data fetching
- TypeScript 5.x: Type safety across all layers — critical for catching financial calculation bugs at compile time
- SQLite + Prisma ORM: Zero-admin database — right choice for <20 users, no separate DB process, trivial migration path to PostgreSQL if needed
- Python 3.11 + FastAPI + yfinance: Stock data sidecar — yfinance is the only free source covering global exchanges; FastAPI exposes it as JSON endpoints
- NextAuth.js v4: Authentication — battle-tested, includes CSRF protection and secure cookie handling; never hand-roll sessions
- Tailwind CSS 3.x + shadcn/ui: Dark-mode UI — `dark:` variant prefix and shadcn's CSS variable system make dark mode structural, not an afterthought
- Recharts 2.x: Portfolio performance charts — React-native, composable, dark-mode-friendly
- Tanstack Query v5: Client-side data fetching — caches stock prices client-side, prevents redundant calls to the Python sidecar
- APScheduler 3.x: Background job scheduling — nightly price refresh runs in-process within FastAPI, no Celery/Redis needed at this scale

### Expected Features

All features are in scope for v1.0 per the project definition. The sequencing question is purely about dependency order.

**Must have (table stakes) — users consider these baseline functionality:**
- Manual buy/sell transaction entry with ticker, date, quantity, price, and optional fee
- Current holdings view per depot, derived from replaying the transaction log
- Average cost basis per holding and unrealized/realized P&L display
- Total depot value and individual position market values
- Stock price display (delayed acceptable — value investors do not need tick data)
- KPI display: P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA (sourced from API, not calculated from scratch)
- Watchlist with basic KPI visibility
- Dark mode UI throughout

**Should have (competitive differentiators — what makes this better than Yahoo Finance Portfolio):**
- Performance graph showing invested capital vs. current market value over time — visualizes whether investing decisions beat holding cash
- DCF intrinsic value calculator with auto-populate from API data plus user-adjustable assumptions — the core value investing tool absent from all free trackers
- Dividend tracking: historical received log (manual entry) and upcoming dividend calendar (derived from holdings + API)
- Watchlist tagging with filter support — curated monitoring vs. a raw dump
- Per-depot public/private visibility — controlled sharing without exposing the full portfolio
- Multi-depot support per user — separates long-term, speculative, or family member tracking

**Defer to v2+:**
- DCF sensitivity table (shows intrinsic value at ±2% growth/discount rate variation) — valuable but not blocking
- Benchmark comparison (portfolio vs. SPY) — the invested-capital-vs-value graph already answers "did my money grow?"
- Broker/CSV import — format diversity is a maintenance burden; manual entry is viable for a small group
- Real-time price streaming — value investing is long-horizon; tick data adds anxiety, not insight
- Tax lot accounting (FIFO/LIFO) — jurisdiction-specific; average cost is correct for most European retail investors
- Multi-currency FX conversion in depot totals — store in transaction currency for v1; conversion is a separate problem
- Social features, mobile native app

### Architecture Approach

The architecture is a Backend-for-Frontend (BFF) monolith: one FastAPI Python backend owns all business logic and external data integration; one Next.js frontend consumes it via REST; one SQLite database persists all state. A daily APScheduler job refreshes stock prices and fundamentals in the background, so user page loads always hit the database cache rather than the external API. The transaction log is the system's source of truth — holdings, P&L, and cost basis are always derived by replaying it, never stored as mutable counters. This append-only event-sourcing pattern makes historical performance reconstruction possible and prevents data integrity drift.

**Major components:**
1. Auth Module (NextAuth.js v4 / FastAPI JWT) — user registration, login, session management, CSRF protection; gates all depot and watchlist operations
2. Transaction Log + P&L Engine — append-only transaction records; Python service replays them to compute holdings, average cost, unrealized/realized P&L
3. Stock Data Sidecar (FastAPI + yfinance + APScheduler) — fetches prices and fundamentals from Yahoo Finance on a nightly schedule; serves cached data to the main app; circuit-breaks on provider failures
4. Market Data Cache (SQLite tables: price_cache, fundamentals_cache) — three-tier caching (in-memory → DB → external API); insulates all user requests from free API rate limits and downtime
5. DCF Service — pure Python calculation merging auto-populated fundamentals with user-saved overrides keyed by (user_id, ticker); user overrides always win
6. Performance Snapshot Job — daily APScheduler task recording (depot_id, date, invested_capital, market_value) for each depot; the performance graph reads from these snapshots, not from on-demand price reconstruction
7. Frontend (Next.js, shadcn/ui, Recharts, Tanstack Query) — dark-mode card UI, performance charts, DCF calculator with live recalculation on input changes

### Critical Pitfalls

1. **Treating yfinance as reliable infrastructure** — Build a data provider abstraction from day one so providers can be swapped. Cache all API responses in the database. Validate every field before persisting (null price, zero price, and 100x price are all failure signals). Implement circuit breaking: if N consecutive calls fail, mark provider degraded. Never call yfinance directly from route handlers.

2. **Missing currency fields from the schema** — Every `Transaction` and `Price` record needs `currency` and `fx_rate` columns from the first migration. Retrofitting this requires a full schema migration and audit of every P&L calculation. Add it before writing a single financial calculation.

3. **Storing derived state instead of deriving it** — Never store `current_quantity`, `average_cost`, or `total_pnl` as mutable columns. These must always be derived by replaying the transaction log. Mutable counters drift from the log, can't reconstruct history, and make the performance graph impossible.

4. **Treating the performance graph as a simple feature** — The graph requires historical prices for every holding on every historical date. On-demand reconstruction from free APIs will hit rate limits and fail for non-US exchanges. The correct approach is a daily snapshot job that records portfolio value as it happens. New depots will have short graphs; communicate this expectation to users.

5. **DCF with wrong defaults or non-adjustable discount rate** — The discount rate is the most sensitive input in a DCF model; hardcoding it produces systematically misleading results. Default to 10%, make it prominently adjustable in the UI, and show the terminal growth rate alongside the output. Cap the terminal growth rate default at 2.5% — anything higher produces absurdly optimistic intrinsic values.

6. **Non-US fundamental data is sparse** — yfinance fundamentals are complete for large-cap US stocks but sparse for European and Asian listings. Build every KPI card to gracefully show "N/A" for missing fields; never show 0 (a P/E of 0 implies infinite earnings, which is actively misleading). Test the KPI display against a Frankfurt-listed stock before shipping.

---

## Implications for Roadmap

The research produces a clear, dependency-driven phase order. Each phase strictly gates the next: no financial calculations without a transaction log, no graph without daily snapshots, no DCF without stock data caching. There is no safe way to reorder the first three phases.

### Phase 1: Foundation — Auth, Schema, and Infrastructure

**Rationale:** Authentication gates every depot and watchlist operation. The database schema — specifically the currency fields on transactions and prices — must be correct before any financial data is stored. Getting these wrong requires painful retroactive migrations. This phase has no user-visible features but is the highest-leverage phase in the project.

**Delivers:** Working user registration/login, the full database schema (users, depots, transactions with currency, stocks, price_cache, fundamentals_cache, depot_snapshots, watchlist, tags, dcf_overrides), Docker Compose setup with nginx and TLS, and the Python sidecar skeleton with FastAPI routes and APScheduler wiring.

**Addresses:** Auth (table stakes), multi-depot management (foundation for everything)

**Avoids:** Missing currency fields (Pitfall 2), stored derived state (Pitfall 3), hand-rolled auth (Pitfall 7)

**Research flag:** Standard patterns — no additional research needed. NextAuth.js v4, Prisma schema design, Docker Compose are all well-documented. Verify Auth.js v5 stability at project start; if stable, adopt it over v4.

### Phase 2: Stock Data Caching Layer

**Rationale:** This phase must precede both the KPI display and the DCF calculator, as both depend on cached fundamentals. It also establishes the nightly APScheduler refresh job and the price_cache table that the performance graph will later read. Building caching infrastructure before it is needed by features prevents the anti-pattern of calling APIs directly from route handlers.

**Delivers:** yfinance integration with three-tier caching (in-memory, price_cache table, fundamentals_cache table), nightly APScheduler refresh job, circuit-breaker pattern on provider failures, FX rate caching for non-USD stocks, ticker validation against exchange suffix conventions (`.DE`, `.AS`, `.TO`).

**Addresses:** Price display (table stakes), foundation for KPI display and DCF

**Avoids:** Unreliable free API dependency (Pitfall 1), N API calls per page load (performance trap), non-US exchange data gaps (Pitfall 10)

**Research flag:** Needs validation before building. Test yfinance against target exchanges (specifically at least one Xetra, Euronext, and TSX stock) before committing to it as primary. Verify current FMP and Alpha Vantage free tier limits.

### Phase 3: Transaction Log and P&L Engine

**Rationale:** The transaction log is the system's core data structure. All portfolio views, the performance graph, and dividend upcoming forecasts derive from it. The P&L engine (Python service that replays transactions) must be correct before any financial output is trusted. Testing this phase thoroughly prevents costly data integrity issues later.

**Delivers:** Transaction CRUD endpoints (buy/sell/dividend/split/corporate action types), P&L engine computing holdings, average cost basis, unrealized and realized P&L by replaying the transaction log, holdings view per depot, depot total value, transaction history table.

**Addresses:** Transaction log, cost basis, P&L, holdings view (all table stakes P1)

**Avoids:** Stored derived state (Pitfall 3), missing corporate action type for stock splits (Pitfall 3), P&L computed from raw sums without split adjustment

**Research flag:** Standard patterns. Double-entry accounting and average cost basis are well-defined. Validate the P&L engine with edge cases: sell-then-buy on same ticker, partial sell, stock split via corporate action record.

### Phase 4: Portfolio Holdings UI and KPI Display

**Rationale:** With auth, caching, and the transaction log in place, this phase connects them into the primary user interface. The holdings view is the daily-use screen for the app. KPI display is a pure rendering layer over cached fundamentals — low implementation risk at this point.

**Delivers:** Full dark-mode holdings UI (depot cards, position rows, P&L badges), stock detail page with P/E, P/B, EV/EBITDA, Debt/Equity, Dividend Yield display, graceful N/A handling for missing fundamentals, price display with TTL indicator.

**Addresses:** Holdings view, KPI display, dark mode UI (all table stakes P1)

**Avoids:** Non-US fundamental data sparsity UX failure (Pitfall 6), displaying 0 instead of N/A for missing fields

**Research flag:** Standard patterns for the UI layer. The non-US KPI coverage limitation is a known constraint; communicate it clearly in the UI rather than hiding it.

### Phase 5: DCF Calculator

**Rationale:** DCF is the primary value investing differentiator. It depends on the fundamentals cache (Phase 2) but not on the transaction log (Phase 3), so it could theoretically be built earlier. It is placed here to ensure the full holdings UI is working first — users need context (what they own, what it costs) before the valuation tool is meaningful.

**Delivers:** DCF calculator endpoint (Python service), two-stage DCF formula (explicit growth phase + Gordon Growth Model terminal value), user-adjustable inputs (discount rate, growth rates, projection years, terminal growth rate), user overrides saved per (user_id, ticker) in dcf_overrides table, margin of safety display, intrinsic value per share, "reset to defaults" pulling fresh API data.

**Addresses:** DCF calculator with auto-populate and user override (differentiator P1)

**Avoids:** Hardcoded discount rate (Pitfall 5), non-adjustable terminal growth rate defaulting too high (Pitfall 5), black-box DCF output without showing inputs (UX pitfall)

**Research flag:** Standard financial formula, no additional research needed. Verify DCF formula against a known worked example (e.g., textbook Apple DCF) before shipping. The formula itself is HIGH confidence; the API data completeness for non-US stocks is MEDIUM.

### Phase 6: Performance Graph

**Rationale:** This is the highest-complexity feature and is correctly placed last among the core features. It requires both the transaction log (Phase 3) and the price cache (Phase 2). Critically, it requires the daily snapshot infrastructure that should have been wired into APScheduler during Phase 2 — the snapshot job must be running before this phase delivers visible output. New depots will have sparse graphs; this is acceptable and expected.

**Delivers:** Daily depot snapshot job (recording invested_capital and market_value per depot per day), performance graph endpoint returning timeseries data, Recharts area/line chart in the frontend (two series: Invested Capital and Market Value), gap-fill logic for weekends and missing price data (carry-forward last known price), placeholder state for new depots with clear messaging.

**Addresses:** Performance graph (differentiator P1, highest complexity)

**Avoids:** On-demand historical reconstruction from free APIs (Pitfall 4), empty graph with no explanation (UX pitfall), assuming price data exists for every calendar day (Pitfall 10)

**Research flag:** Needs careful design. The snapshot approach is the correct architectural decision; validate it is wired into APScheduler from Phase 2 or add it there. Test gap-fill logic with a Xetra-listed stock's historical data to confirm carry-forward works.

### Phase 7: Dividend Tracking

**Rationale:** Dividend tracking has two distinct sub-features with different data sources: historical received (user-entered transactions) and upcoming forecasted (API data + current holdings). These must remain separate data models. This phase depends on the transaction log (Phase 3) for holdings and the stock data cache (Phase 2) for ex-dividend date data.

**Delivers:** DividendReceived model (manual entry, actual amount, actual date, depot-scoped), DividendForecast model (API-sourced, ex-dividend date, estimated amount, clearly labeled "estimated"), upcoming dividend calendar derived from current holdings and API data, historical dividend income summary by year.

**Addresses:** Dividend tracking (differentiator P1)

**Avoids:** Conflating received vs. forecasted dividends in one model (Pitfall 8), relying on API for reliable upcoming dividend data for non-US stocks (sparse coverage), displaying estimated amounts with same confidence as confirmed received amounts

**Research flag:** Standard design pattern. Confidence is HIGH for data model separation. MEDIUM for upcoming dividend API coverage — test with a European dividend stock to confirm yfinance returns ex-dividend date and dividend amount.

### Phase 8: Watchlist with Tagging

**Rationale:** Watchlist is independent of the transaction log — stocks can be monitored without owning them. It is placed last because it is a monitoring tool rather than a core portfolio feature. The tagging system requires the junction table schema (watchlist_entries, tags, watchlist_tags) designed correctly from the start to avoid the comma-separated string anti-pattern.

**Delivers:** Watchlist CRUD, per-entry KPI summary (price + P/E at minimum, full KPI set on expansion), free-form tagging with multi-tag support and filter by tag, clear visual distinction between watchlist (monitoring) and depot (ownership).

**Addresses:** Watchlist with tagging (table stakes + differentiator P1)

**Avoids:** Comma-separated tags in a single column (anti-pattern), watchlist UI that confuses monitoring with ownership

**Research flag:** Standard patterns. Tag junction table design is well-documented. No additional research needed.

### Phase Ordering Rationale

- Phases 1-3 are strictly ordered by hard dependencies: schema must precede data, data cache must precede derived KPIs, transaction log must precede P&L.
- Phase 4 (Holdings UI) is the first user-visible delivery. Everything before it is infrastructure; this is where the application becomes tangible.
- Phase 5 (DCF) could be swapped with Phase 6 in delivery order. DCF is placed before the performance graph because it is self-contained (no graph infrastructure needed) and delivers high user value with moderate complexity.
- Phase 6 (Performance Graph) is correctly last among core features — it depends on both prior infrastructure phases and has the highest implementation complexity.
- Phases 7-8 (Dividends, Watchlist) are parallel in dependency terms; either can come first. Dividends are placed first because they are more tightly integrated with the holdings model.

### Research Flags

Phases needing deeper research or pre-build validation:

- **Phase 2 (Stock Data Caching):** Test yfinance against all target exchanges before committing. Verify current rate limit behavior from a VPS IP. Validate FMP and Alpha Vantage free tier limits — they change frequently.
- **Phase 6 (Performance Graph):** Validate that daily snapshots via APScheduler work as expected. Test gap-fill behavior with actual non-US exchange data (not simulated). Confirm yfinance `history()` returns usable data for target global exchanges.

Phases with standard patterns where research-phase can be skipped:

- **Phase 1 (Foundation):** Auth, schema design, Docker Compose are all well-documented. Verify Auth.js v5 stability at project start.
- **Phase 3 (Transaction Log + P&L):** Average cost basis accounting is a stable financial standard. Implementation is pure logic.
- **Phase 4 (Holdings UI + KPIs):** Rendering layer over cached data. Standard React/Next.js patterns.
- **Phase 5 (DCF Calculator):** Financial formula is textbook-standard. Verify against a known worked example, not additional research.
- **Phase 7 (Dividend Tracking):** Data model separation is the key design decision — already resolved.
- **Phase 8 (Watchlist):** Standard CRUD + junction table for tags. No novel patterns.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | MEDIUM | Core choices (Next.js, TypeScript, SQLite, FastAPI, yfinance) are well-reasoned. Version numbers are based on August 2025 training data — verify Auth.js v5, Recharts v3, Tailwind v4 stability before pinning. yfinance rate limits are LOW confidence; test empirically. |
| Features | HIGH | Financial domain knowledge (cost basis, P&L, DCF formula, value investing KPIs) is stable industry standard. Feature prioritization matches standard portfolio tracker patterns. yfinance field names (trailingPE, freeCashflow, etc.) should be verified against current library documentation before implementation. |
| Architecture | MEDIUM | Two-service monolith pattern is clearly correct for this scale. Append-only transaction log pattern is well-established. Snapshot approach for performance graph is the right call. Confidence reduced by inability to verify current API behavior and library compatibility at build time. |
| Pitfalls | HIGH-MEDIUM | Pitfalls derived from stable domain knowledge (accounting standards, security practices, financial math) are HIGH confidence. API-specific pitfalls (yfinance breaking, Alpha Vantage 200-OK-errors) are MEDIUM — behaviors are known but current status needs empirical verification. |

**Overall confidence:** MEDIUM

### Gaps to Address

- **yfinance current stability (Feb 2026):** Training data shows two breaking changes in 2023-2024. Current state unknown. Mitigation: run a test script against 5-10 target tickers (including at least one from Xetra, Euronext, TSX) from the target VPS IP before Phase 2 begins.

- **Auth.js v5 stability (Feb 2026):** Was in beta with API changes as of August 2025. May now be stable. Mitigation: check https://authjs.dev at project start; use v4 if v5 API is still unstable.

- **Tailwind v4 + shadcn/ui compatibility:** Tailwind 4 uses a different config model; shadcn/ui compatibility was unconfirmed as of August 2025. Mitigation: check shadcn/ui changelog at project start. Use Tailwind 3.x if compatibility is unconfirmed.

- **Non-US fundamental data completeness:** yfinance fundamentals for European/Asian mid-caps are known to be sparse, but the exact extent varies by exchange and ticker. Mitigation: test with representative non-US stocks during Phase 4; design all KPI cards with N/A state from the start.

- **FMP and Alpha Vantage free tier limits:** Both change frequently. Research used August 2024 figures (FMP: 250/day, Alpha Vantage: 25/day). Mitigation: verify current limits at project start before designing the fallback provider strategy.

- **DCF FCF data quality for non-US stocks:** Free cash flow data from yfinance is complete for large-cap US stocks but sparse for European/Asian listings. Mitigation: build the DCF UI to accept full manual override of all inputs; show "data unavailable" rather than a DCF result based on zero or null FCF.

---

## Sources

### Primary (HIGH confidence — stable domain knowledge)
- Financial accounting principles: average cost basis, P&L calculation, cost basis methods — industry-standard accounting definitions
- DCF formula: two-stage discounted cash flow with Gordon Growth Model terminal value — standard CFA/finance curriculum
- Portfolio tracker UX patterns: transaction log, holdings view, watchlist, performance graph — synthesized from domain knowledge of the space
- Auth security best practices: bcrypt/argon2id, CSRF, HTTPS enforcement, brute-force rate limiting — well-established security standards

### Secondary (MEDIUM confidence — training knowledge of libraries, verify before use)
- Next.js 14.x App Router documentation patterns — stable as of August 2025
- Prisma ORM 5.x + SQLite — well-documented combination
- NextAuth.js v4 documentation — stable; v5 status unknown as of project date
- yfinance 0.2.x GitHub README — field names and coverage claims; verify current state
- Tailwind CSS 3.x documentation — stable; v4 compatibility with shadcn/ui unconfirmed
- Recharts 2.x — stable; v3 alpha status unknown as of project date
- FastAPI 0.110+ documentation — stable async patterns
- APScheduler 3.x — background task patterns for Python

### Tertiary (LOW confidence — verify empirically before implementation)
- yfinance global exchange coverage and rate limit behavior — scraping-based, subject to Yahoo Finance changes; must test before Phase 2
- Alpha Vantage free tier: 25 req/day (as of 2024) — verify current limits
- Financial Modeling Prep free tier: 250 req/day (as of 2024) — verify current limits; coverage and pricing change frequently
- Stooq as fallback data source — CSV-based European exchange data; reliability unknown

---

*Research completed: 2026-02-22*
*Ready for roadmap: yes*
