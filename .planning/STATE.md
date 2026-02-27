---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: Analytics
status: unknown
last_updated: "2026-02-27T20:31:38.390Z"
progress:
  total_phases: 14
  completed_phases: 14
  total_plans: 42
  completed_plans: 42
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-25)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Phase 5 — Watchlist

## Current Position

Phase: 06 (DCF Calculator)
Plan: 3 of 3 complete
Status: Complete
Last activity: 2026-02-26 — Phase 06 all plans complete (DCF engine, calculator UI, ticker links)

Progress: [█████████░] ~51% (v1.1 at 3/5 phases, phase 5 complete)

## Performance Metrics

**Velocity:**
- Total plans completed: 25 (v1.0)
- Average duration: ~5 min
- Total execution time: ~2.1 hours

**By Phase (v1.0):**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation | 7/7 | ~42 min | 6 min |
| 01.1-private-depot-sharing | 3/3 | ~11 min | 4 min |
| 01.2-mobile-first-layout | 2/2 | ~7 min | 4 min |
| 02-stock-data-cache | 3/3 | ~71 min | 24 min |
| 03-transactions-p-l | 3/3 | ~19 min | 6 min |
| 03.1-ticker-search | 3/3 | ~10 min | 3 min |
| 03.1.1-cash-dividends | 4/4 | ~29 min | 7 min |

**Recent Trend:**
- Last 5 plans: ~7 min average
- Trend: Stable

*Updated after each plan completion*
| Phase 04-holdings-kpi-display P01 | 1 | 1 tasks | 2 files |
| Phase 04-holdings-kpi-display P02 | 5 | 2 tasks | 2 files |
| Phase 05-watchlist P01 | 2 | 2 tasks | 4 files |
| Phase 05-watchlist P02 | 5 | 2 tasks | 4 files |
| Phase 05-watchlist P03 | 8 | 2 tasks | 4 files |
| Phase 05.1-hybrid-price-caching-loading-states P01 | 4 | 2 tasks | 1 files |
| Phase 05.1-hybrid-price-caching-loading-states P02 | 2 | 2 tasks | 4 files |
| Phase 05.1-hybrid-price-caching-loading-states P03 | 2 | 2 tasks | 2 files |
| Phase 05.1-hybrid-price-caching-loading-states P04 | 5 | 2 tasks | 4 files |
| Phase 09-ux-polish-nav-gaps P01 | 5 | 2 tasks | 3 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting v1.1:

- [03-03]: HoldingRow props are all strings — Decimal objects cannot cross RSC boundary; .toFixed() called before passing as props
- [02-03]: BigInt serialization fix — NextResponse.json() silently drops Prisma BigInt fields; use new Response(JSON.stringify(..., bigint-replacer))
- [Pre-build]: Performance graph uses daily snapshots not on-demand reconstruction — snapshot job must be wired in Phase 7
- [v1.1 research]: formatKpi(value, decimals) must return 'N/A' for null — never 0; test with ALV.DE and 7203.T
- [v1.1 research]: Watchlist page must batch-read all FundamentalsCache rows in one Prisma query — no per-entry API calls at render time
- [v1.1 research]: DCF null FCF must show "Data unavailable — enter manually" state, not $0 intrinsic value
- [v1.1 research]: Snapshot job scheduled at fixed UTC time ("0 23 * * *") after markets close — never relative interval
- [Phase 04-01]: formatKpi returns 'N/A' for null/undefined/NaN — never '0' or blank, enforced by dedicated test case
- [Phase 04-01]: Decimal-to-display conversion (e.g., dividendYield x 100) is the caller's responsibility — formatKpi only formats
- [Phase 04-02]: Dividend yield stored at 6 decimal precision; display layer multiplies x100 for percentage display
- [Phase 05-01]: deleteMany (not delete) for DELETE endpoint avoids throw on missing row; ownership check built-in via userId filter
- [Phase 05-01]: Tag ownership verified before $transaction in PUT tags route — prevents cross-user tag assignment
- [Phase 05-02]: WatchlistRow interface exported from watchlist-table.tsx stub; page.tsx imports it; Plan 05-03 fills in implementation
- [Phase 05-02]: Watchlist page uses single batch prisma.fundamentalsCache.findMany for all tickers — no per-entry API calls at render time
- [Phase 05-03]: StockSearchResult uses symbol (not ticker) field — AddToWatchlistDialog uses selectedStock.symbol for POST body
- [Phase 05-03]: DropdownMenu used instead of Popover for tag editing — Popover not installed; onCloseAutoFocus prevents unwanted dismiss
- [Phase 05.1-01]: getCachedQuoteSWR calls after() only when stale — no background work for fresh cache; warmTickerCache uses Promise.all for parallel ~300ms price+fundamentals fetch
- [Phase 05.1-02]: after() used for stale-cache warming in POST routes — no latency cost on form submit for already-cached tickers
- [Phase 05.1-02]: Sync warmTickerCache for null cache — ticker never cached, UI would poll stale immediately otherwise; ~300ms acceptable on form submit
- [Phase 05.1-03]: Skeleton shown only when kpisLoading===true AND value===null — existing null rows never show skeleton
- [Phase 05.1-03]: startKpiPolling uses 500ms linear interval — cache warm completes in ~300ms so first poll nearly always succeeds
- [Phase 05.1-03]: Polling timeout after 20 attempts (10s) clears kpisLoading silently — no error toast; falls back to dash/N/A
- [Phase 05.1-04]: DepotHoldingsSection uses useRef to track previous holdings reference — isRefreshing clears when RSC sends new array reference after router.refresh()
- [Phase 05.1-04]: Skeleton shown only for 6 cells (currentPrice, KPI fields); unrealizedPnl excluded to avoid conflicting with established N/A UX for zero-price holdings
- [Phase 09-01]: DCF empty state CTA placed in watchlist-client.tsx not watchlist-table.tsx — add-to-watchlist-dialog.tsx imports WatchlistRow from watchlist-table.tsx; reverse import would be circular
- [Phase 09-01]: DCF nav label is 'DCF' (not 'DCF Calculator') — mobile bottom bar requires short labels

### Roadmap Evolution

- Phase 05.1 inserted after Phase 5: Hybrid Price Caching + Loading States (URGENT)

### Pending Todos

- Add database migration step to initial setup (database)

### Blockers/Concerns

- [Phase 7 — research flag]: FX rate fetching for multi-currency snapshot conversion not yet implemented; verify getCachedQuote works for EURUSD=X style tickers during Phase 7 planning
- [Phase 8 — research flag]: yahoo-finance2 calendarEvents coverage for non-US stocks (ALV.DE, 7203.T) is MEDIUM confidence; verify at Phase 8 implementation time
- [Phase 7 — research flag]: shadcn chart.tsx recharts v3 compatibility (PR #8486 open as of 2026-02-25); patch inline if needed on npx shadcn@latest add chart

## Session Continuity

Last session: 2026-02-25
Stopped at: Completed 05.1-hybrid-price-caching-loading-states plan 04 (depot holdings loading skeleton + DepotHoldingsSection)
Resume file: None
