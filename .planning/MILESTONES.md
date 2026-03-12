# Project Milestones: Depot Manager

## v2.2 Housekeeping & Admin (Shipped: 2026-03-12)

**Delivered:** Admin user management, bug fixes for production issues, and developer documentation — style guide and README rewrite.

**Phases completed:** 19–21 (3 phases, 7 plans)

**Key accomplishments:**
- Admin user management: extensible admin shell with user list, create/delete dialogs, and password reset with auto-generated temp passwords
- Forced password change flow: mustChangePassword field in Better Auth session, blocking modal on first login after admin reset
- Bug fixes: watchlist name display (writePriceCache name propagation), DCF sensitivity table column accumulation (unified useMemo), tabular-nums consistency audit
- STYLE-GUIDE.md (422 lines): full OKLch color palette, dark mode architecture, radius system, font setup, layout patterns, shadcn component inventory
- README.md rewrite (125 lines): fresh-clone-to-running guide with env vars, seed-admin, migrate deploy, and 7 common pitfalls

**Stats:**
- ~46,063 lines of TypeScript
- 3 phases, 7 plans, ~35 commits
- 6 days (2026-03-06 → 2026-03-12)
- 1 UAT gap closure plan (19-04: fixed AlertDialogAction + mustChangePassword session field)

**Git range:** Phase 19 → Phase 21

**What's next:** TBD (run `/gsd:new-milestone`)

---

## v2.1 Analytics & Polish (Shipped: 2026-03-06)

**Delivered:** Deeper analytical capabilities — total return with dividends, multicurrency FX conversion, stock analysis page with price chart and fundamentals, and performance graph overhaul with cash area and dynamic Y-axis.

**Phases completed:** 15–18.1 (5 phases, 18 plans)

**Key accomplishments:**
- Shared formatting library (`format.ts`) with thousand separators, compact k/M notation, and consistent currency/percent display across all views
- Total return calculation includes dividend income alongside capital gain; depot KPI cards reflect total return %
- Performance graph: dynamic Y-axis scaling, stacked gray cash area, market value line includes cash balance
- Multicurrency FX conversion via cached Yahoo Finance FX pairs — holdings and dashboard convert to depot base currency
- Stock analysis page per ticker: 1Y price chart, 9-KPI fundamentals card, DCF calculator, company profile with sector/industry
- Integration cleanup: deleted stale /dcf pages, fixed hardcoded USD in backfill, consolidated duplicate ticker search components

**Stats:**
- ~44,777 lines of TypeScript
- 5 phases, 18 plans, ~40 commits
- 6 days (2026-03-01 → 2026-03-06)
- 1 decimal phase (18.1 v2.1 Cleanup — gap closure from milestone audit)
- 224 files changed, +34,205 / -2,021 lines

**Git range:** Phase 15 → Phase 18.1

**What's next:** v2.2 — TBD (run `/gsd:new-milestone`)

---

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
