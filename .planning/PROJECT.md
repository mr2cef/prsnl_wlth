# Depot Manager

## What This Is

A self-hosted, dark-mode web application for a small group of friends to track their stock investments like value investors. Each user manages multiple depots (portfolios) with full transaction history, real-time holdings and P&L, live stock ticker search, value investor KPIs (P/E, P/B, D/E, EV/EBITDA), DCF intrinsic value calculator, interactive performance graphs, dividend calendar, and a personal watchlist with multi-tag filtering — built on Yahoo Finance data.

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

### Active

- [ ] Portfolio dashboard with total value, P&L, and allocation across all depots
- [ ] Sparklines / trend indicators on stock rows (holdings, watchlist, dashboard)
- [ ] Remove redundant bottom nav; keep hamburger menu only
- [ ] Reduce navigation clicks between key destinations
- [ ] Multi-row spreadsheet-like transaction entry
- [ ] Quick-add repeat mode (form stays open pre-filled after each entry)
- [ ] CSV import and export of transactions
- [ ] Easier transaction editing and correction
- [ ] Fix valuation not loading for newly added stocks (blank until page refresh)
- [ ] DCF sensitivity table (growth rate × discount rate matrix)
- [ ] Watchlist "In Depot" indicator showing which watchlist stocks user already owns
- [ ] Multi-currency dividend support

### Out of Scope

- Real-time price streaming — delayed/daily refresh is sufficient for value investing
- Mobile native app — responsive web is sufficient
- Paid data sources — only free APIs (Yahoo Finance, etc.)
- Broker integration / automated trade execution — manual entry only (CSV import is in scope)
- Social features (comments, likes, following) — visibility is read-only, not social
- Benchmark comparison in performance graph — TWR calculation complexity
- Historical KPI charts (P/E over time) — requires daily fundamentals history
- Multiple DCF models per ticker (bull/bear/base) — two-stage growth is sufficient
- Push notifications for dividend dates — no push delivery mechanism

## Context

- **Shipped v1.0** (2026-02-25): Auth, multi-depot, sharing, mobile UI, stock cache, transactions, P&L
- **Shipped v1.1** (2026-02-27): KPIs, watchlist, hybrid caching, DCF calculator, performance graph, dividend calendar, UX polish
- **v2.0 focus**: Dashboard, navigation cleanup, bulk data entry, CSV import/export, inline sparklines, valuation bug fix, DCF sensitivity, multi-currency dividends
- ~39,260 LOC TypeScript/TSX | Next.js 16, Prisma, SQLite, Better Auth, shadcn/ui, Yahoo Finance v3, Recharts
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

## Current Milestone: v2.0 User Experience

**Goal:** Transform the app from functional tool to polished daily-driver — dashboard overview, streamlined navigation, bulk data entry with CSV support, inline trend context, and targeted analytics additions.

**Target features:**
- Portfolio dashboard (total value, P&L, allocation, sparklines)
- Navigation cleanup (remove bottom nav, reduce clicks)
- Bulk transaction entry (multi-row form, quick-add repeat, CSV import/export)
- Transaction editing improvements
- Inline sparklines / trend indicators everywhere
- Valuation loading bug fix
- DCF sensitivity table, watchlist "In Depot" indicator, multi-currency dividends

---
*Last updated: 2026-02-27 after v2.0 milestone start*
