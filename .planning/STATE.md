---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: unknown
last_updated: "2026-02-25T19:08:13.412Z"
progress:
  total_phases: 7
  completed_phases: 7
  total_plans: 25
  completed_plans: 25
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-22)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Phase 03.1.1 — Cash & Dividend Transactions

## Current Position

Phase: 03.1.1 (Cash & Dividend Transactions) — COMPLETE
Plan: 03.1.1-04 COMPLETE
Status: Phase Complete — all 4 plans done; CASH IN/OUT/DIVIDEND transactions visible in Holdings and Transaction History; human-verified
Last activity: 2026-02-25 — Plan 03.1.1-04: Display layer with CASH row in HoldingsTable, 5-color TypeBadge in TransactionHistory, computeCashBalance wired into depot page; human-verified end-to-end

Progress: [████████░░] 35%

## Performance Metrics

**Velocity:**
- Total plans completed: 10
- Average duration: ~5 min
- Total execution time: ~0.8 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 7/7 | ~40 min | 6 min |
| 01.1-private-depot-sharing | 3/3 | ~11 min | 4 min |
| 01.2-mobile-first-layout | 2/2 | ~7 min | 4 min |

**Recent Trend:**
- Last 5 plans: 5 min, 5 min, 2 min, 2 min, 2 min
- Trend: Baseline stable

*Updated after each plan completion*
| Phase 02-stock-data-cache P01 | 7 | 3 tasks | 7 files |
| Phase 02-stock-data-cache P02 | 29 | 4 tasks | 9 files |
| Phase 02-stock-data-cache P03 | 35 | 3 tasks | 4 files |
| Phase 03-transactions-p-l P01 | 2 | 1 task (TDD: 2 commits) | 2 files |
| Phase 03-transactions-p-l P02 | 7 | 2 tasks | 3 files |
| Phase 03-transactions-p-l P03 | 10 | 3 tasks | 4 files |
| Phase 03.1-01 P01 | 2 | 2 tasks | 2 files |
| Phase 03.1-02 P02 | 3 | 1 tasks | 1 files |
| Phase 03.1-stock-ticker-search-when-adding-transactions P03 | 5 | 1 tasks | 2 files |
| Phase 03.1.1-cash-dividend-transactions P02 | 7 | 3 tasks | 4 files |
| Phase 03.1.1-cash-dividend-transactions P01 | 7 | 2 tasks | 5 files |
| Phase 03.1.1-cash-dividend-transactions P03 | 4 | 2 tasks | 2 files |
| Phase 03.1.1-cash-dividend-transactions P04 | 8 | 2 tasks | 3 files |
| Phase 03.1.1-cash-dividend-transactions P04 | 10 | 3 tasks | 3 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Pre-build]: Currency fields (currency, fx_rate) must be on Transaction and Price records from the first migration — retrofitting is extremely painful
- [Pre-build]: Transaction log is append-only; never store derived state (current_quantity, average_cost, total_pnl) as mutable columns
- [Pre-build]: Performance graph uses daily snapshots (APScheduler) not on-demand reconstruction — snapshot job must be wired in Phase 2
- [Pre-build]: yfinance is unreliable; build provider abstraction layer from day one; all API calls go through cache, never directly from route handlers
- [01-01]: Prisma 7 breaking change: datasource URL moved from schema.prisma to prisma.config.ts; client output is src/generated/prisma not node_modules/.prisma
- [01-01]: 15 models total (Verification is a separate Better Auth model required by standard adapter)
- [01-01]: shadcn/ui new-york style confirmed working with Tailwind v4 — no tailwind.config.js needed
- [01-01]: Better-auth chosen over NextAuth.js v4 (confirmed stable at 1.4.18)
- [01-02]: Prisma 7 client instantiation requires SqlDriverAdapterFactory adapter or accelerateUrl — used @prisma/adapter-better-sqlite3 for SQLite
- [01-02]: better-sqlite3 native bindings must be compiled (node-gyp rebuild); pnpm blocks build scripts by default — add better-sqlite3 to onlyBuiltDependencies
- [01-02]: Next.js 16 route protection uses src/proxy.ts with export named 'proxy' (not middleware.ts/middleware)
- [01-02]: Prisma client import path is @/generated/prisma/client (not @prisma/client) — Prisma 7 custom output path
- [01-03]: enableSystem=false enforces dark mode always, never follows OS preference per UI-01
- [01-03]: Route group split: (app) = AppShell sidebar, (auth) = minimal centered layout — zero config for protected vs unprotected pages
- [01-03]: suppressHydrationWarning on <html> required by next-themes to suppress server/client class mismatch warning
- [01-04]: Private depot non-owner access returns 404 not 403 — do not reveal depot existence (privacy-correct 404 pattern)
- [01-04]: Write operations (PATCH, DELETE) use ownerId-only filter — isPublic status never grants write access
- [01-04]: New depots default to isPublic=false regardless of request body — must explicitly PATCH to make public
- [Phase 01-05]: Admin guard is dual-layer: layout.tsx blocks render for non-admins, adminCreateUser action re-checks role independently — defense in depth
- [Phase 01-05]: Login: router.refresh() after router.push('/dashboard') ensures session cookie is reflected in RSC tree immediately
- [01-06]: Server Components query Prisma directly (not own API) — avoids cookie forwarding complexity for Server Component data fetching
- [01-06]: Switch component created manually using radix-ui umbrella package (pnpm unavailable in shell); matches existing project pattern
- [01-06]: Settings page uses useEffect for data fetch — render-body setState calls are an anti-pattern causing issues in React Strict Mode
- [01-07]: Seed scripts must use scrypt (not bcrypt) — Better Auth credential provider uses scrypt; bcrypt hash cannot be verified on login
- [01-07]: Better Auth admin plugin requires banned/banReason/banExpires fields on User model — add to schema from the start in future projects
- [01.1-01]: User search uses direct prisma.user.findMany (not auth.api.listUsers) — admin-only listUsers would block share invite UX for regular users
- [01.1-01]: POST /shares uses upsert for idempotent share creation — updates accessLevel if share already exists, never returns conflict error
- [01.1-01]: Exclude scripts/ from tsconfig.json — seed scripts run via tsx directly, not part of Next.js build (fixes @noble/hashes type error)
- [01.1-02]: Depot visibility pattern: OR[ownerId, isPublic, shares.some.userId] — apply to all future depot queries that need share visibility
- [01.1-02]: isShared prop defaults false in DepotCard — existing callers need no changes; only "Shared with me" section passes isShared=true
- [01.1-02]: sharedDepots partitioned by !isPublic — public depots appear in Public section even if shared (public status takes precedence)
- [Phase 01.1-03]: DepotShareManager exported as named export for explicit import clarity; isAdding tracks userId string for per-row disable state
- [Phase 01.2-01]: CSS-only responsive nav (hidden md:flex / flex md:hidden) — no useMediaQuery, no hydration risk
- [Phase 01.2-01]: h-[100dvh] instead of h-screen — iOS Safari browser chrome overlaps h-screen content
- [Phase 01.2-01]: pb-16 md:pb-0 on main — bottom nav clearance pattern for fixed bottom bars on mobile
- [Phase 01.2]: w-full added before max-w-lg on settings page — ensures explicit full-width on mobile viewports
- [Phase 01.2]: p-4 md:p-6 responsive padding pattern established for all (app) page outer containers; space-y-4 md:space-y-6 for vertical spacing
- [Phase 02-stock-data-cache]: yahoo-finance2 v3 uses class-based API (new YahooFinance()) not singleton import
- [Phase 02-stock-data-cache]: FailedYahooValidationError caught by err.name check (not instanceof) — no ./lib/errors package export in v3
- [Phase 02-stock-data-cache]: finnhub package has no TypeScript types — created local finnhub.d.ts declaration in src/lib/stock/
- [Phase 02-stock-data-cache]: Finnhub DefaultApi v2.0.13 takes apiKey in constructor (new DefaultApi(apiKey)) — old authentications pattern is v1
- [02-02]: PriceCache TTL uses date field (date-series); FundamentalsCache TTL uses fetchedAt field (single record) — asymmetry enforced in separate functions
- [02-02]: FK upsert pattern: upsert Stock before PriceCache/FundamentalsCache to prevent FK violation
- [02-02]: writePriceCache: close=quote.price, currency=quote.currency??'USD' (NOT NULL constraint requires fallback)
- [02-02]: vitest include scoped to src/**/*.test.ts to exclude .claude/ tools test files
- [02-03]: Croner protect:true prevents overlapping nightly runs; timezone:Europe/Berlin ensures post-market-close execution
- [02-03]: jobStarted boolean guard in refresh-stock-cache.ts prevents double-registration under Next.js dev HMR
- [02-03]: BigInt serialization fix — NextResponse.json() silently drops Prisma BigInt fields; use new Response(JSON.stringify(..., bigint-replacer)) for any route querying FundamentalsCache
- [02-03]: Cache-first route returns 200 with null fields for unknown tickers (STOCK-03 graceful N/A) — no 404 for uncached tickers
- [03-01]: computeHoldings closes position with holdings.delete(ticker) — no zero-qty sentinel in map; filter loop at end is a safety net only
- [03-01]: TxnInput exported as named interface — callers can type-check input before passing to computeHoldings
- [03-01]: SELL oversell: newQty.isNegative() → skip (not throw) — graceful handling of bad data in input
- [03-02]: canRead = owner | isPublic | any share; canWrite = owner | write-share only (consistent with depot visibility pattern from 01.1-02)
- [03-02]: fxRate hardcoded to 1 in Phase 3 — not exposed in API or form; field exists in schema for future multi-currency support
- [03-02]: shadcn/ui table and select components created manually (pnpm unavailable in shell) — same precedent as 01-06 switch component
- [03-02]: Zod v4 transform pattern: .transform(s => s.toUpperCase()) for ticker/currency (.toUpperCase() method dropped from ZodString in Zod v4)
- [03-03]: HoldingRow props are all strings — Decimal objects cannot cross RSC boundary; .toFixed() called before passing as props
- [03-03]: canWriteShare query reuses depot share pattern from 01.1-02 — write-share grants Add Transaction access parity with owner
- [03-03]: Graceful N/A for unavailable quotes — null currentPrice/unrealizedPnl/unrealizedPnlPct never crashes UI
- [Phase 03.1-01]: exchangeToCurrency returns null for unknown exchange codes — callers must not auto-fill when null
- [Phase 03.1-01]: GET /api/stocks/search errors return [] for graceful degradation — user can type ticker manually
- [Phase 03.1-02]: onMouseDown+preventDefault on dropdown buttons prevents blur race condition in TickerSearchInput
- [Phase 03.1-02]: z-50 on TickerSearchInput dropdown required for Dialog stacking context
- [Phase 03.1-03]: Input import retained alongside TickerSearchInput — ticker field replaced but other form fields still use plain Input
- [Phase 03.1.1-02]: computeCashBalance uses price field for cash amount in CASH_IN/CASH_OUT/DIVIDEND (dual-use field)
- [Phase 03.1.1-02]: TxnInput nullable pattern: ticker/quantity null for cash-only transactions, non-null for stock transactions
- [Phase 03.1.1-02]: Null-filter pattern in jobs: .filter((tk): tk is string => tk !== null) for ticker arrays from nullable DB column
- [Phase 03.1.1-01]: CASH_IN/CASH_OUT store ticker=null, quantity=null; DIVIDEND stores ticker, quantity=null — price field stores cash/dividend amount
- [Phase 03.1.1-01]: superRefine validates per-type requirements at Zod layer; Stock upsert guarded by if(ticker) to avoid FK violation for CASH types
- [Phase 03.1.1-03]: DIVIDEND mode in TickerSearchInput reuses SELL branch verbatim — shows holdings with quantity, no API call
- [Phase 03.1.1-03]: Separate amount field in form for CASH/DIVIDEND avoids price-per-share semantic confusion; mapped to price in onSubmit payload
- [Phase 03.1.1-03]: showFeesField = BUY/SELL only; useEffect on transactionType resets stale RHF fields on type change
- [Phase 03.1.1]: TypeBadge lookup table pattern: centralize all badge config in TYPE_BADGE_CONFIG Record, render with single component — cleaner than chained ternary for 5+ types
- [Phase 03.1.1]: CASH row shows when cashBalance \!== '0.00'; empty state only when both holdings and cash are zero — cash-only depots show CASH row instead of empty state
- [Phase 03.1.1]: transactionRows reversed before RSC mapping — most-recent-first display without mutating ASC-ordered array used by computeHoldings
- [Phase 03.1.1-cash-dividend-transactions]: TypeBadge lookup table pattern: centralize all badge config in TYPE_BADGE_CONFIG Record, render with single component — cleaner than chained ternary for 5+ types
- [Phase 03.1.1-cash-dividend-transactions]: CASH row shows when cashBalance !== '0.00'; empty state only when both holdings and cash are zero — cash-only depots show CASH row instead of empty state
- [Phase 03.1.1-cash-dividend-transactions]: transactionRows reversed before RSC mapping — most-recent-first display without mutating ASC-ordered array used by computeHoldings

### Roadmap Evolution

- Phase 01.1 inserted after Phase 1: Private depot sharing with invited users (URGENT)
- Phase 01.2 inserted after Phase 1: Mobile-first layout and UX redesign (URGENT)
- Phase 03.1 inserted after Phase 3: Stock ticker search when adding transactions (URGENT)
- Phase 03.1.1 inserted after Phase 03.1: Cash & dividend transactions — deposit/withdraw cash and record received dividends per depot (URGENT)

### Pending Todos

- Add database migration step to initial setup (database)

### Blockers/Concerns

- [Phase 2 resolved]: yahoo-finance2 confirmed working for Xetra (SAP.DE) and Euronext (AIR.PA) — human-verified 2026-02-23
- [Phase 2]: Verify current FMP and Alpha Vantage free tier rate limits (figures in research are from 2024 and change frequently)
- [Phase 1 resolved]: Tailwind v4 + shadcn/ui confirmed compatible at project start — new-york style works
- [Phase 1 resolved]: better-sqlite3 native bindings needed — node-gyp available on this system; add to pnpm onlyBuiltDependencies for future installs
- [Phase 1 resolved]: Better Auth admin plugin schema fields (banned, banReason, banExpires) — added via fix commit during 01-07

## Session Continuity

Last session: 2026-02-25
Stopped at: Completed 03.1.1-04-PLAN.md — Phase 03.1.1 complete: display layer with CASH row, 5-color TypeBadge, and total market value; human-verified all 5 transaction types
Resume file: .planning/phases/03.1.1-cash-dividend-transactions-deposit-withdraw-cash-and-record-received-dividends-per-depot/03.1.1-04-SUMMARY.md
