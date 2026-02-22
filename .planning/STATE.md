# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-22)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Phase 1 — Foundation

## Current Position

Phase: 1 of 8 (Foundation)
Plan: 6 of 7 in current phase
Status: In progress
Last activity: 2026-02-22 — Plan 01-06 complete: Depot management UI (DEPOT-01 through DEPOT-04 and UI-01 satisfied)

Progress: [████░░░░░░] 10%

## Performance Metrics

**Velocity:**
- Total plans completed: 6
- Average duration: 6 min
- Total execution time: 0.5 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 6/7 | 35 min | 6 min |

**Recent Trend:**
- Last 5 plans: 9 min, 5 min, 5 min, 5 min, 4 min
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

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 2]: Verify yfinance against target exchanges (Xetra, Euronext, TSX) from VPS IP before committing — scraper has broken twice in 2023-2024
- [Phase 2]: Verify current FMP and Alpha Vantage free tier rate limits (figures in research are from 2024 and change frequently)
- [Phase 1 resolved]: Tailwind v4 + shadcn/ui confirmed compatible at project start — new-york style works
- [Phase 1 resolved]: better-sqlite3 native bindings needed — node-gyp available on this system; add to pnpm onlyBuiltDependencies for future installs

## Session Continuity

Last session: 2026-02-22
Stopped at: Completed 01-06-PLAN.md — Depot management UI (DEPOT-01 through DEPOT-04, UI-01)
Resume file: None
