# Project Milestones: Depot Manager

## v2.0 User Experience (Shipped: 2026-02-28)

**Phases completed:** 5 phases, 13 plans, 0 tasks

**Key accomplishments:**
- (none recorded)

---

## v1.1 Analytics (Shipped: 2026-02-27)

**Delivered:** Value investor analytical toolkit — KPIs per holding, personal watchlist with multi-tag filtering, DCF intrinsic value calculator, interactive performance graph, and dividend calendar.

**Phases completed:** 4–9 (7 phases, 17 plans)

**Key accomplishments:**
- Holdings KPI Display: P/E, P/B, Dividend Yield, D/E, EV/EBITDA per holding with graceful N/A fallback via formatKpi utility
- Personal Watchlist: Add/remove stocks via ticker search, multi-tag organization with AND-filter, inline KPIs
- Hybrid Price Caching: SWR-style cache with skeleton loading states; zero blocking API calls at render time
- DCF Calculator: Two-stage intrinsic value model with auto-populated inputs, dual "API vs Your" display, persistent user overrides
- Performance Graph: Interactive invested capital vs market value chart with KPI cards, time presets (1M/3M/6M/1Y/All), brush scrubber
- Dividend Calendar: Upcoming ex-dates and estimated payouts via nightly job + manual refresh

**Stats:**
- ~39,260 lines of TypeScript
- 7 phases, 17 plans, 35 feature commits
- 5 days from start to ship (2026-02-22 → 2026-02-27)
- 1 decimal phase insertion (05.1 Hybrid Price Caching)
- 1 gap closure phase (09 UX Polish)

**Git range:** `feat(04-01)` → `feat(09-01)`

**What's next:** v1.2 — Analytics enhancements (DCF sensitivity table, time range presets, watchlist "In Depot" indicator, multi-currency dividends)

---

## v1.0 MVP (Shipped: 2026-02-25)

**Delivered:** Self-hosted stock portfolio manager with auth, multi-depot management, transactions & P&L, stock data cache, and mobile-first UI.

**Phases completed:** 1–3.1.1 (7 phases, 25 plans)

**Key accomplishments:**
- Auth stack with invite-only registration (Better Auth + Prisma)
- Multi-depot management with per-depot public/private visibility and explicit sharing
- Mobile-first responsive UI with dual-nav pattern (sidebar + bottom nav + Sheet)
- Stock data cache (Yahoo Finance v3, TTL, nightly refresh)
- Transactions & P&L with WACB holdings engine (TDD)
- Cash & dividend transactions with derived CASH row

**Stats:**
- ~35,500 lines of TypeScript
- 7 phases, 25 plans
- 4 days (2026-02-22 → 2026-02-25)

**Git range:** `feat(01-01)` → `feat(03.1.1-04)`

**What's next:** v1.1 Analytics — KPIs, DCF, performance graph, dividend calendar, watchlist

---
