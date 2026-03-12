# Depot Manager

## What This Is

A self-hosted, dark-mode web application for a small group of friends to track their stock investments like value investors. Each user manages multiple depots (portfolios) with full transaction history, real-time holdings and P&L, live stock ticker search, value investor KPIs (P/E, P/B, D/E, EV/EBITDA), DCF intrinsic value calculator with 5×5 sensitivity table, interactive performance graphs with cash area and dynamic Y-axis, dividend calendar, personal watchlist with multi-tag filtering, portfolio dashboard with FX-converted totals and allocation charts, per-ticker stock analysis page with price chart and fundamentals, and CSV data portability — built on Yahoo Finance data.

## Core Value

Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## Requirements

### Validated

- ✓ User can register via admin-issued invite, log in and out, session persists — v1.0
- ✓ User can create multiple depots, each independently public or private — v1.0
- ✓ Public depots are visible read-only to other users; private depots are invisible — v1.0
- ✓ Depot owners can share private depots with specific users (read or write) — v1.0
- ✓ App is dark mode by default; fully responsive on mobile viewports (375px+) — v1.0
- ✓ Stock price and fundamentals served from Yahoo Finance with TTL cache and nightly refresh — v1.0
- ✓ Users log BUY/SELL transactions; app calculates holdings, average cost basis (WACB), and P&L — v1.0
- ✓ Users deposit/withdraw cash and record dividends; CASH row visible in holdings — v1.0
- ✓ Live ticker search when adding transactions (BUY: Yahoo search, SELL/DIVIDEND: holdings filter) — v1.0
- ✓ Each holding shows P/E, P/B, Dividend Yield, D/E, EV/EBITDA with graceful N/A — v1.1
- ✓ Personal watchlist with add/remove, multi-tag filtering, inline KPIs — v1.1
- ✓ SWR-style price caching with skeleton loading states; zero blocking API calls — v1.1
- ✓ DCF intrinsic value calculator: auto-populated, user-adjustable, saved per (user, ticker) — v1.1
- ✓ Performance graph: invested capital vs market value with KPI cards, time presets, brush — v1.1
- ✓ Dividend calendar: upcoming ex-dates and estimated payouts from current holdings — v1.1
- ✓ Navigation cleanup: hamburger-only mobile nav, frosted glass top bar, border accent active state — v2.0
- ✓ Holdings and watchlist ticker rows link directly to stock analysis page — v2.0
- ✓ tabular-nums on all financial figures; text-2xl KPI card values — v2.0
- ✓ Transaction edit dialog pre-filled with current values; delete with confirmation — v2.0
- ✓ Quick-add repeat mode keeps form open pre-filled after each submission — v2.0
- ✓ Watchlist "In Depot" badge for stocks user already owns — v2.0
- ✓ Dividend calendar shows native currency per row — v2.0
- ✓ Valuation KPIs load without page refresh (polling after new stock added) — v2.0
- ✓ 30-day price sparklines on holdings and watchlist rows — v2.0
- ✓ DCF page 5×5 sensitivity table (discount rate × terminal growth rate) — v2.0
- ✓ Portfolio dashboard: total market value + P&L + allocation donut per currency group — v2.0
- ✓ Depot card shows 30-day market value sparkline — v2.0
- ✓ Multi-row bulk transaction entry form with atomic writes — v2.0
- ✓ CSV export of all transactions for a depot (client-side download) — v2.0
- ✓ CSV import with preview table, per-row validation, and duplicate detection — v2.0
- ✓ Total return includes dividend income alongside capital gain; KPI cards show total return % — v2.1
- ✓ Consistent thousand separators and compact k/M notation on all financial displays — v2.1
- ✓ Bulk entry dialog wider on desktop; bulk buttons hidden on mobile — v2.1
- ✓ Shared/public depots visually distinguished (colored left border) — v2.1
- ✓ Performance graph: dynamic Y-axis, gray cash area, market value includes cash — v2.1
- ✓ Multicurrency FX conversion via cached Yahoo FX pairs; unified dashboard totals — v2.1
- ✓ Stock analysis page per ticker: 1Y price chart, 9-KPI fundamentals, DCF, company profile — v2.1
- ✓ Dead code cleanup, DB migration docs, stale page deletion, component consolidation — v2.1
- ✓ Admin page with extensible layout, user list, create/delete, password reset — v2.2
- ✓ Forced password change flow with blocking modal on first login — v2.2
- ✓ Watchlist name display fix, DCF sensitivity table stability, tabular-nums audit — v2.2
- ✓ STYLE-GUIDE.md documenting visual design system (OKLch palette, dark mode, layout patterns) — v2.2
- ✓ README.md rewritten as fresh-clone-to-running guide — v2.2

### Active

#### v2.3 Deployment & Containerization
- [ ] Docker container with multi-stage production build
- [ ] docker-compose.yml for one-liner deployment
- [ ] Persistent data via volume-mounted SQLite
- [ ] Deployment documentation in README
- [ ] Multi-currency FX conversion for market value in performance graph (TODO fix)

### Out of Scope

- Real-time price streaming — delayed/daily refresh is sufficient for value investing
- Mobile native app — responsive web is sufficient
- Paid data sources — only free APIs (Yahoo Finance, etc.)
- Broker integration / automated trade execution — manual entry only (CSV covers bulk load)
- Social features (comments, likes, following) — visibility is read-only, not social
- Benchmark comparison in performance graph — TWR calculation complexity
- Historical KPI charts (P/E over time) — requires daily fundamentals history
- Multiple DCF models per ticker (bull/bear/base) — two-stage growth is sufficient
- Push notifications for dividend dates — no push delivery mechanism
- FX conversion of dividends — no reliable free FX source; show native currency instead
- Column mapping wizard for CSV import — fixed documented format is sufficient for small user group

## Context

- **Shipped v1.0** (2026-02-25): Auth, multi-depot, sharing, mobile UI, stock cache, transactions, P&L
- **Shipped v1.1** (2026-02-27): KPIs, watchlist, hybrid caching, DCF calculator, performance graph, dividend calendar, UX polish
- **Shipped v2.0** (2026-02-28): Navigation cleanup, transaction CRUD, sparklines, DCF sensitivity, portfolio dashboard, CSV import/export, bulk entry
- **Shipped v2.1** (2026-03-06): Total return with dividends, number formatting, performance graph overhaul, FX conversion, stock analysis page, integration cleanup
- **Shipped v2.2** (2026-03-12): Admin user management, bug fixes, STYLE-GUIDE.md, README rewrite
- ~46,063 LOC TypeScript/TSX | Next.js 16, Prisma, SQLite, Better Auth, shadcn/ui, Yahoo Finance v3, Recharts, papaparse
- Self-hosted on a small private server; small trusted user group
- "Depot" is the user's term for portfolio — use throughout

## Constraints

- **Data**: Only free-tier data sources — no paid API subscriptions
- **Stock Universe**: Global exchanges (not US-only)
- **Hosting**: Small server — lightweight stack, no heavy infrastructure
- **Users**: Small closed group — security matters but scale doesn't

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Multiple depots per user | Separate long-term vs. speculative holdings | ✓ Good |
| Per-depot privacy (not per-user) | Granular control — share some, keep others private | ✓ Good |
| Transaction-log model | Enables P&L, cost basis, and historical graph | ✓ Good |
| Decimal phase numbering | Insert urgent work without renumbering | ✓ Good |
| Nullable ticker/quantity on Transaction | Required for CASH_IN, CASH_OUT, DIVIDEND types | ✓ Good |
| Yahoo Finance v3 class-based API | Free, global, class-based | ✓ Good |
| Cash balance derived from transactions | No separate cash account — single source of truth | ✓ Good |
| DCF auto + adjustable | Auto-populate from data but let user override | ✓ Good — dual display well-received |
| One watchlist per user | Watchlist is personal curation, not per-depot | ✓ Good — multi-tag covers organization |
| SWR-style caching (getCachedQuoteSWR) | Never block renders; skeleton + poll pattern | ✓ Good — zero-latency page loads |
| On-demand performance computation | No snapshot table; compute from transactions + PriceCache | ✓ Good — simpler than daily snapshot job |
| formatKpi returns N/A for null/undefined | Never show 0 or blank for missing data | ✓ Good — consistent across all KPI displays |
| Hamburger-only mobile nav (v2.0) | Bottom tab bar took space and duplicated desktop nav | ✓ Good — cleaner mobile layout |
| tabular-nums convention on financial figures (v2.0) | Digit alignment for scannable numbers | ✓ Good — applied universally |
| PriceSparkline reused across holdings and watchlist (v2.0) | Single component, two consumers | ✓ Good — no duplication |
| MarketValueSparkline separate from PriceSparkline (v2.0) | Different data shapes (ChartPoint vs close) | ✓ Good — no forced unification |
| Currency-group aggregation for dashboard (v2.0) | No FX conversion; group by depot currency | ✓ Good — preserves data integrity |
| Client-side CSV export via Blob (v2.0) | No server round-trip; instant download | ✓ Good — simpler and faster |
| papaparse for CSV import (v2.0) | Robust parsing, header normalization, skipEmptyLines | ✓ Good — handles edge cases well |
| Duplicate detection before any write (v2.0) | Composite key (date+type+ticker+price+qty) | ✓ Good — prevents double-import |
| prisma.$transaction for bulk insert (v2.0) | Atomic: all rows succeed or none | ✓ Good — consistent with single-row |
| Shared format.ts utility (v2.1) | One formatter library for currency, percent, compact notation | ✓ Good — used by all 4 phases |
| FX conversion on current value only (v2.1) | Historical cost basis uses Transaction.fxRate at trade time | ✓ Good — avoids misleading retroactive FX |
| FxRateCache separate model (v2.1) | Don't pollute PriceCache with FX pair tickers | ✓ Good — clean schema separation |
| Stock analysis replaces /dcf route (v2.1) | /stocks/[ticker] extends DCF into full research page | ✓ Good — single destination for research |
| Dynamic Y-axis on performance graph (v2.1) | Fixed 0 baseline flattened meaningful movements | ✓ Good — data range visible |
| Cash area as gray stacked area (v2.1) | Shows idle cash over time beneath market value line | ✓ Good — clear visual separation |
| Admin resets password only, never sets directly (v2.2) | Admin generates temp password; user sets their own | ✓ Good — security separation |
| mustChangePassword via Better Auth additionalFields (v2.2) | Exposes custom field in session.user type without cast | ✓ Good — type-safe |
| Button instead of AlertDialogAction for async confirms (v2.2) | Radix auto-closes dialog before async handler completes | ✓ Good — pattern now standard |
| STYLE-GUIDE.md separate from CONVENTIONS.md (v2.2) | Design tokens vs code patterns — no overlap | ✓ Good — clear boundary |
| Conditional spread for null-safe Prisma upsert (v2.2) | Prisma treats key with undefined as present | ✓ Good — prevents overwriting stored values |

---
## Current Milestone: v2.3 Deploy & Containerize

**Goal:** Make the app deployable with a single `docker compose up` command, with persistent data and clear documentation.

**Target features:**
- Dockerfile with multi-stage production build (Next.js standalone)
- docker-compose.yml for one-liner deployment
- Volume-mounted SQLite for data persistence
- Deployment docs in README
- Fix remaining TODO (FX conversion in performance graph)

---
*Last updated: 2026-03-12 after v2.3 milestone started*
