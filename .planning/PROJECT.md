# Depot Manager

## Current Milestone: v1.1 Analytics

**Goal:** Equip value investors with the analytical tools they need — KPIs, DCF intrinsic value, performance graph, dividend calendar, and a personal watchlist.

**Target features:**
- KPIs per holding (P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA) with graceful N/A
- DCF intrinsic value calculator — auto-populated, user-adjustable, saved per (user, ticker)
- Performance graph: invested capital vs. current market value over time
- Dividend calendar: upcoming dividends from current holdings + API data
- Watchlist with multi-tag support

## What This Is

A self-hosted, dark-mode web application for a small group of friends to track their stock investments like value investors. Each user manages multiple depots (portfolios) with full transaction history (buy, sell, cash deposits, dividends), real-time holdings and P&L, and a live stock ticker search — built on Yahoo Finance data. Intrinsic value analysis (KPIs, DCF), performance graphs, dividend calendar, and watchlist are planned for v1.1.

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

### Active

- [ ] Each holding shows value investor KPIs: P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA
- [ ] KPI fields degrade gracefully (N/A not error) when API data is unavailable
- [ ] DCF intrinsic value calculator: auto-populated from financial data, user-adjustable, saved per (user, ticker)
- [ ] Each depot shows a performance graph: invested capital vs. current market value over time
- [ ] Dividend tracking: upcoming dividend calendar from current holdings and API data
- [ ] Each user has exactly one watchlist with multi-tag support (stocks can overlap with depots)

### Out of Scope

- Real-time price streaming — delayed/daily refresh is sufficient for value investing
- Mobile native app — responsive web is sufficient
- Paid data sources — only free APIs (Yahoo Finance, etc.)
- Broker integration / automated trade import — manual transaction entry only
- Social features (comments, likes, following) — visibility is read-only, not social

## Context

- **Shipped v1.0** (2026-02-25): Auth, multi-depot management, depot sharing, mobile UI, stock data cache, transactions & P&L, cash/dividend transactions, live ticker search
- ~35,500 LOC TypeScript/TSX | Next.js 16, Prisma, SQLite, Better Auth, shadcn/ui, Yahoo Finance v3
- Self-hosted on a small private server; small trusted user group
- "Depot" is the user's term for portfolio — use throughout
- Cash balance is derived from transactions (no separate cash account); shown as CASH row in holdings

## Constraints

- **Data**: Only free-tier data sources — no paid API subscriptions
- **Stock Universe**: Global exchanges (not US-only)
- **Hosting**: Small server — lightweight stack, no heavy infrastructure
- **Users**: Small closed group — security matters but scale doesn't

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Multiple depots per user | Separate long-term vs. speculative holdings | ✓ Good — users naturally segment portfolios |
| Per-depot privacy (not per-user) | Granular control — share some, keep others private | ✓ Good — extended to explicit sharing in 01.1 |
| Transaction-log model | Enables P&L, cost basis, and historical graph | ✓ Good — WACB engine proven correct via TDD |
| Decimal phase numbering | Insert urgent work without renumbering | ✓ Good — used for 01.1, 01.2, 03.1, 03.1.1 |
| Nullable ticker/quantity on Transaction | Required for CASH_IN, CASH_OUT, DIVIDEND types | ✓ Good — clean cascade with null guards |
| Yahoo Finance v3 class-based API | Free, global, class-based (new YahooFinance()) | ✓ Good — covers global exchanges |
| Cash balance derived from transactions | No separate cash account — CASH row in holdings | ✓ Good — single source of truth |
| DCF auto + adjustable | Auto-populate from data but let user override | — Pending (v1.1) |
| One watchlist per user | Watchlist is personal curation, not per-depot | — Pending (v1.1) |

---
*Last updated: 2026-02-25 after v1.1 milestone start*
