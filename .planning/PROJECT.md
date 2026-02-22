# Depot Manager

## What This Is

A self-hosted, dark-mode web application for a small group of friends to track their stock investments like value investors. Each user manages multiple depots (portfolios) with transaction history, a shared-or-private watchlist, dividend tracking, and intrinsic value analysis — all powered by free financial data sources.

## Core Value

Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.

## Current Milestone: v1.0 Initial Build

**Goal:** Build the complete Depot Manager — auth, multi-depot portfolio tracking, transaction history, performance graphs, watchlist, stock KPIs, DCF calculator, and dividend tracking.

**Target features:**
- User authentication and account management
- Multi-depot portfolio creation with public/private visibility
- Transaction logging with P&L and cost basis calculation
- Performance graph (invested capital vs. current market value)
- Watchlist with tagging support
- Stock data from free APIs (global exchanges)
- Value investor KPIs (P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA)
- DCF intrinsic value calculator (auto-populated + user-adjustable)
- Dividend tracking (historical + upcoming)
- Dark mode UI with card-based layout

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Users can register and log in; each user has a personal account
- [ ] Each user can create multiple depots; each depot is independently public or private
- [ ] Public depots are visible (read-only) to other users in the group; private depots are invisible
- [ ] Users log buy/sell transactions; app calculates current holdings, average cost, and P&L
- [ ] Each depot shows a performance graph: invested capital vs. current market value over time
- [ ] Each user has exactly one watchlist with tagging support (stocks can have multiple tags)
- [ ] Stocks can exist on watchlist, in a depot, or both independently (flexible overlap)
- [ ] Stock data (price, fundamentals) is sourced from free APIs covering global exchanges
- [ ] Each stock displays value investor KPIs: P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA
- [ ] DCF intrinsic value calculator: auto-populated from financial data, fully adjustable by user
- [ ] Dividend tracking: log historically received dividends + show upcoming dividends from holdings
- [ ] UI is dark mode by default with a clean card-based layout

### Out of Scope

- Real-time price streaming — delayed/daily refresh is sufficient for value investing
- Mobile native app — responsive web is sufficient
- Paid data sources — only free APIs (Yahoo Finance, etc.)
- Broker integration / automated trade import — manual transaction entry only
- Social features (comments, likes, following) — visibility is read-only, not social

## Context

- Self-hosted on a small private server (user owns the infrastructure)
- Small, trusted user group — no public signup, likely invite-only
- Value investing focus means fundamentals and intrinsic value matter more than tick-by-tick price
- "Depot" is the user's term for portfolio — use this terminology throughout
- Free data sources to consider: Yahoo Finance (yfinance), Alpha Vantage, Financial Modeling Prep (free tier)

## Constraints

- **Data**: Only free-tier data sources — no paid API subscriptions
- **Stock Universe**: Global exchanges (not US-only)
- **Hosting**: Small server — lightweight stack, no heavy infrastructure
- **Users**: Small closed group — security matters but scale doesn't

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Multiple depots per user | Users may want to separate e.g. long-term vs. speculative holdings | — Pending |
| Per-depot privacy (not per-user) | Granular control — share some, keep others private | — Pending |
| Transaction-log model | Enables P&L, cost basis, and historical performance graph | — Pending |
| DCF auto + adjustable | Auto-populate from data but let user override assumptions | — Pending |
| One watchlist per user | Watchlist is personal curation, not per-depot | — Pending |

---
*Last updated: 2026-02-22 after milestone v1.0 started*
