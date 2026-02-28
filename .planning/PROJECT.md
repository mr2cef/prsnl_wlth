# Depot Manager

## What This Is

A self-hosted, dark-mode web application for a small group of friends to track their stock investments like value investors. Each user manages multiple depots (portfolios) with full transaction history, real-time holdings and P&L, live stock ticker search, value investor KPIs (P/E, P/B, D/E, EV/EBITDA), DCF intrinsic value calculator with 5×5 sensitivity table, interactive performance graphs, dividend calendar, personal watchlist with multi-tag filtering, portfolio dashboard with allocation and sparklines, and CSV data portability — built on Yahoo Finance data.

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
- ✓ Holdings and watchlist ticker rows link directly to DCF page — v2.0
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
- ✓ Multi-currency portfolios show separate totals per currency (no FX conversion) — v2.0
- ✓ Multi-row bulk transaction entry form with atomic writes — v2.0
- ✓ CSV export of all transactions for a depot (client-side download) — v2.0
- ✓ CSV import with preview table, per-row validation, and duplicate detection — v2.0

### Active

#### Current Milestone: v2.1 Analytics & Polish

**Goal:** Deepen analytical capabilities (total return with dividends, multicurrency, stock analysis page) and polish remaining UX gaps (thousand separators, graph fixes, responsive bulk entry).

**Target features:**
- [ ] Dividends counted in total return on investment (ROI/TWR calculation update)
- [ ] Multicurrency support — compute all values in depot base currency via FX rates
- [ ] Portfolio performance graph: dynamic Y axis scaling; gray area shows cash (not invested capital)
- [ ] Performance graph subtracts cash from market value line
- [ ] Bulk entry dialog wider on desktop; bulk buttons hidden on mobile
- [ ] Thousand separator for all numbers throughout the app
- [ ] Stock analysis page per ticker (price chart, fundamentals, DCF, news)
- [ ] Differentiate shared/public depot visual appearance (background color)
- [ ] Add database migration step to initial setup documentation
- [ ] Delete dead code: src/components/watchlist-actions.tsx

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
- ~41,500 LOC TypeScript/TSX | Next.js 16, Prisma, SQLite, Better Auth, shadcn/ui, Yahoo Finance v3, Recharts, papaparse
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

---
*Last updated: 2026-02-28 after v2.1 Analytics & Polish milestone started*
