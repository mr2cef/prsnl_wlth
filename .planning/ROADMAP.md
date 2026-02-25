# Roadmap: Depot Manager

## Overview

Eight phases deliver the complete Depot Manager for v1.0. The first three phases are strictly dependency-ordered infrastructure: auth and schema must precede data, the stock data caching layer must precede all KPI and DCF work, and the transaction log must precede all portfolio calculations. Phase 4 is the first user-visible delivery. Phases 5-8 each deliver a complete, independent feature capability that builds on that foundation.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Auth, full DB schema with currency fields, depot management, Docker Compose infrastructure
- [x] **Phase 2: Stock Data Cache** - yfinance integration, DB caching with TTL, nightly refresh job, graceful degradation
- [x] **Phase 3: Transactions & P&L** - Transaction log, P&L engine, holdings calculation, average cost basis
- [ ] **Phase 4: Holdings & KPI Display** - First user-visible UI: holdings per depot, KPI cards with graceful N/A handling
- [ ] **Phase 5: DCF Calculator** - Auto-populated from stock data, user-adjustable inputs, saved overrides per user/ticker
- [ ] **Phase 6: Performance Graph** - Daily depot snapshots, invested capital vs. market value timeseries chart
- [ ] **Phase 7: Dividend Tracking** - Received dividend log and upcoming dividend calendar from current holdings
- [ ] **Phase 8: Watchlist** - Personal watchlist with multi-tag support, independent from depots

## Phase Details

### Phase 1: Foundation
**Goal**: Users can securely access their accounts and manage depots; the complete database schema is in place with currency fields from the first migration
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, DEPOT-01, DEPOT-02, DEPOT-03, DEPOT-04, UI-01
**Success Criteria** (what must be TRUE):
  1. User can register via admin-issued invite, log in with email/password, and stay logged in across browser refreshes
  2. User can log out from any page and their session is invalidated
  3. User can create, rename, and delete named depots
  4. User can set each depot independently as public or private; public depots are visible read-only to other logged-in users; private depots are invisible to them
  5. The app renders in dark mode by default throughout all pages
**Plans**: 7 plans

Plans:
- [x] 01-01-PLAN.md — Bootstrap Next.js 16 project and write complete Prisma schema (all phases)
- [x] 01-02-PLAN.md — Better Auth setup: server, client, Prisma adapter, proxy route protection
- [x] 01-03-PLAN.md — Root layout with dark mode (next-themes) and app shell/auth layouts
- [x] 01-04-PLAN.md — Depot REST API: list, create, read, update, delete with visibility enforcement
- [x] 01-05-PLAN.md — Login page and admin user creation UI (invite-only flow)
- [x] 01-06-PLAN.md — Depot UI pages: list, create, detail, settings (rename, visibility, delete)
- [x] 01-07-PLAN.md — Admin seed script and human verification checkpoint

### Phase 01.2: Mobile-first layout and UX redesign (INSERTED)

**Goal:** App navigation and page layout is fully usable on mobile viewports (375px+) using CSS-only responsive design with dual-nav pattern (desktop sidebar + mobile bottom nav + Sheet hamburger)
**Depends on:** Phase 1
**Requirements**: UI-02
**Plans:** 2/2 plans complete

Plans:
- [ ] 01.2-01-PLAN.md — AppShell dual-nav redesign (desktop sidebar hidden on mobile, MobileBottomNav, Sheet hamburger)
- [ ] 01.2-02-PLAN.md — Responsive page padding for all (app) pages + human verification checkpoint

### Phase 01.1: Private depot sharing with invited users (INSERTED)

**Goal:** Depot owners can grant specific existing users read or write access to their private depots; shared users see shared depots in a dedicated section of their depot list
**Depends on:** Phase 1
**Requirements**: SHARE-01, SHARE-02, SHARE-03, SHARE-04, SHARE-05
**Plans:** 3/3 plans complete

Plans:
- [ ] 01.1-01-PLAN.md — DepotShare schema migration and share management API routes (+ user search)
- [ ] 01.1-02-PLAN.md — Extend access checks in all 4 query sites and add "Shared with me" depot list section
- [ ] 01.1-03-PLAN.md — DepotShareManager UI component and settings page integration + human verify

### Phase 2: Stock Data Cache
**Goal**: The app reliably serves delayed price and fundamental data for global exchange stocks without hitting free API rate limits or crashing on missing data
**Depends on**: Phase 1
**Requirements**: STOCK-01, STOCK-02, STOCK-03
**Success Criteria** (what must be TRUE):
  1. Searching for a stock (US or non-US exchange) returns a price and available fundamentals sourced from a free API
  2. A nightly background job refreshes cached prices and fundamentals without user interaction
  3. Repeated page loads within the cache TTL do not trigger new API calls
  4. When a stock has incomplete fundamental data (e.g., a Frankfurt-listed mid-cap), the app displays available fields and shows N/A for missing ones without crashing
**Plans**: 3 plans

Plans:
- [x] 02-01-PLAN.md — Provider abstraction layer: StockProvider interface + yahoo-finance2 + Finnhub fallback implementations
- [x] 02-02-PLAN.md — Cache layer + cache-first service with TTL logic (TDD)
- [x] 02-03-PLAN.md — Nightly refresh job, instrumentation.ts wiring, GET /api/stocks/[ticker] route + human verify

### Phase 3: Transactions & P&L
**Goal**: Users can log buy and sell transactions and the app correctly calculates their current holdings, average cost basis, and P&L from the transaction log
**Depends on**: Phase 1
**Requirements**: TXN-01, TXN-02, TXN-03
**Success Criteria** (what must be TRUE):
  1. User can log a buy or sell transaction with ticker, date, quantity, price, and currency for any depot they own
  2. After logging transactions, the app displays current holdings per depot with correct quantity, average cost basis, and unrealized P&L derived by replaying the transaction log
  3. User can view the full transaction history for a depot in chronological order
**Plans**: 3 plans

Plans:
- [x] 03-01-PLAN.md — WACB holdings engine: pure computeHoldings() function with TDD (weighted average cost basis)
- [x] 03-02-PLAN.md — Transaction API routes (GET list + POST create) + shadcn table/select install
- [x] 03-03-PLAN.md — Depot page rebuild: live holdings + transaction history + add-transaction dialog + human verify

### Phase 03.1: Stock ticker search when adding transactions (INSERTED)

**Goal:** When adding a transaction, the Ticker field shows a live typeahead dropdown — BUY mode searches Yahoo Finance, SELL mode filters current depot holdings — so users can find stocks by name or partial symbol without knowing the exact ticker
**Depends on:** Phase 3
**Plans:** 3/3 plans complete

Plans:
- [ ] 03.1-01-PLAN.md — Search API route (GET /api/stocks/search) + exchange→currency utility
- [ ] 03.1-02-PLAN.md — TickerSearchInput combobox component (BUY API search + SELL local filter)
- [ ] 03.1-03-PLAN.md — Wire combobox into AddTransactionDialog + depot page + human verify

### Phase 03.1.1: Cash & dividend transactions — deposit/withdraw cash and record received dividends per depot (INSERTED)

**Goal:** Users can deposit and withdraw cash from a depot and record received dividends per stock; the cash balance is derived from transactions and shown as a dedicated CASH row in the holdings table, included in the depot's total value
**Depends on:** Phase 3.1
**Requirements:** CASH-01, CASH-02, CASH-03
**Plans:** 2/4 plans executed

Plans:
- [ ] 03.1.1-01-PLAN.md — Prisma schema migration (nullable ticker/quantity) + transaction API extended to 5 types
- [ ] 03.1.1-02-PLAN.md — TDD: computeCashBalance pure function + updated TxnInput interface
- [ ] 03.1.1-03-PLAN.md — TickerSearchInput DIVIDEND mode + AddTransactionDialog 5-type conditional form
- [ ] 03.1.1-04-PLAN.md — HoldingsTable CASH row + TransactionHistory 5-color badges + depot page wiring + human verify

### Phase 4: Holdings & KPI Display
**Goal**: Users see their depot holdings in a complete dark-mode UI with value investor KPIs displayed per stock
**Depends on**: Phase 2, Phase 3
**Requirements**: KPI-01, KPI-02
**Success Criteria** (what must be TRUE):
  1. Each holding in a depot displays P/E, P/B, Dividend Yield, Debt/Equity, and EV/EBITDA from the cached fundamentals
  2. KPI fields show N/A (not zero, not blank, not an error) when API data is unavailable for that field
  3. The depot holdings page is laid out with dark-mode card components and is usable as the primary daily-use screen
**Plans**: TBD

### Phase 5: DCF Calculator
**Goal**: Users can compute an intrinsic value estimate for any stock using auto-populated inputs from financial data, adjust the assumptions to their own view, and save those overrides
**Depends on**: Phase 2
**Requirements**: DCF-01, DCF-02, DCF-03, DCF-04
**Success Criteria** (what must be TRUE):
  1. Opening the DCF calculator for a stock auto-populates growth rate, discount rate, terminal growth rate, and projection years from cached fundamental data
  2. User can edit any DCF input and see the computed intrinsic value per share update immediately
  3. User's adjusted inputs are saved per (user, ticker) so they persist across sessions
  4. The calculator displays intrinsic value per share alongside current market price, making the valuation gap immediately readable
  5. User can reset inputs to the API-sourced defaults at any time
**Plans**: TBD

### Phase 6: Performance Graph
**Goal**: Each depot shows a historical chart of invested capital versus current market value so users can see whether their portfolio is growing relative to what they put in
**Depends on**: Phase 2, Phase 3
**Requirements**: GRAPH-01
**Success Criteria** (what must be TRUE):
  1. Each depot page shows a chart with two lines: invested capital over time and market value over time
  2. The chart reflects actual historical data accumulated from daily snapshots, not on-demand reconstruction
  3. For new depots with few snapshots, the chart displays an appropriate placeholder rather than an empty or broken chart
**Plans**: TBD

### Phase 7: Dividend Tracking
**Goal**: Users can log dividends they have received and see an upcoming dividend calendar derived from their current holdings and API data
**Depends on**: Phase 2, Phase 3
**Requirements**: DIV-01, DIV-02
**Success Criteria** (what must be TRUE):
  1. User can log a historically received dividend for a holding, including the amount and date received
  2. The app shows an upcoming dividend calendar listing expected ex-dividend dates and estimated amounts for stocks in the user's depots, sourced from the API cache
  3. Received dividends and forecasted upcoming dividends are visually distinguished (confirmed vs. estimated)
**Plans**: TBD

### Phase 8: Watchlist
**Goal**: Each user has a personal watchlist where they can monitor stocks independently of their depots, organized with multi-tag filtering
**Depends on**: Phase 2
**Requirements**: WATCH-01, WATCH-02, WATCH-03
**Success Criteria** (what must be TRUE):
  1. Each user has exactly one personal watchlist; adding or removing stocks on the watchlist has no effect on any depot
  2. User can add a stock to the watchlist and apply one or more free-form tags to it
  3. User can filter the watchlist by tag to see only tagged stocks
  4. A stock can appear on the watchlist and inside a depot simultaneously with no coupling between the two
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 7/7 | Complete | 2026-02-22 |
| 01.1. Private depot sharing | 3/3 | Complete    | 2026-02-23 |
| 01.2. Mobile-first layout | 2/2 | Complete    | 2026-02-23 |
| 2. Stock Data Cache | 3/3 | Complete | 2026-02-23 |
| 3. Transactions & P&L | 3/3 | Complete | 2026-02-24 |
| 4. Holdings & KPI Display | 0/TBD | Not started | - |
| 5. DCF Calculator | 0/TBD | Not started | - |
| 6. Performance Graph | 0/TBD | Not started | - |
| 7. Dividend Tracking | 0/TBD | Not started | - |
| 8. Watchlist | 0/TBD | Not started | - |
