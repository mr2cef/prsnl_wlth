# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-22)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Phase 1 — Foundation

## Current Position

Phase: 1 of 8 (Foundation)
Plan: 1 of 7 in current phase
Status: In progress
Last activity: 2026-02-22 — Plan 01-01 complete: Next.js 16 scaffold + full Prisma schema

Progress: [█░░░░░░░░░] 2%

## Performance Metrics

**Velocity:**
- Total plans completed: 1
- Average duration: 7 min
- Total execution time: 0.1 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 1/7 | 7 min | 7 min |

**Recent Trend:**
- Last 5 plans: 7 min
- Trend: Baseline established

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

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 2]: Verify yfinance against target exchanges (Xetra, Euronext, TSX) from VPS IP before committing — scraper has broken twice in 2023-2024
- [Phase 2]: Verify current FMP and Alpha Vantage free tier rate limits (figures in research are from 2024 and change frequently)
- [Phase 1 resolved]: Tailwind v4 + shadcn/ui confirmed compatible at project start — new-york style works

## Session Continuity

Last session: 2026-02-22
Stopped at: Completed 01-01-PLAN.md — Next.js scaffold + Prisma schema
Resume file: None
