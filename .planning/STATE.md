# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-22)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Phase 2 — Stock Data Cache

## Current Position

Phase: 01.2 of 8+ (Mobile-first layout and UX redesign) — AWAITING HUMAN VERIFY (2/2 plans done, checkpoint pending)
Plan: Plan 01.2-02 Task 1 complete — awaiting human visual verification checkpoint
Status: Phase 01.2 task work complete; human checkpoint required to close
Last activity: 2026-02-23 — Plan 01.2-02 Task 1 complete: responsive padding on all (app) pages

Progress: [█████░░░░░] 17%

## Performance Metrics

**Velocity:**
- Total plans completed: 8
- Average duration: 6 min
- Total execution time: ~0.6 hours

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

### Roadmap Evolution

- Phase 01.1 inserted after Phase 1: Private depot sharing with invited users (URGENT)
- Phase 01.2 inserted after Phase 1: Mobile-first layout and UX redesign (URGENT)

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 2]: Verify yfinance against target exchanges (Xetra, Euronext, TSX) from VPS IP before committing — scraper has broken twice in 2023-2024
- [Phase 2]: Verify current FMP and Alpha Vantage free tier rate limits (figures in research are from 2024 and change frequently)
- [Phase 1 resolved]: Tailwind v4 + shadcn/ui confirmed compatible at project start — new-york style works
- [Phase 1 resolved]: better-sqlite3 native bindings needed — node-gyp available on this system; add to pnpm onlyBuiltDependencies for future installs
- [Phase 1 resolved]: Better Auth admin plugin schema fields (banned, banReason, banExpires) — added via fix commit during 01-07

## Session Continuity

Last session: 2026-02-23
Stopped at: 01.2-02 checkpoint:human-verify — Task 1 complete (responsive padding), awaiting human visual verification
Resume file: None
