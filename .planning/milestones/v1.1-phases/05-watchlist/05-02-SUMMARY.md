---
phase: 05-watchlist
plan: "02"
subsystem: watchlist
tags: [rsc, navigation, data-loading, serialization]
dependency_graph:
  requires: []
  provides: [watchlist-page, watchlist-row-interface, nav-watchlist-link]
  affects: [app-shell, mobile-nav, watchlist-table]
tech_stack:
  added: []
  patterns: [batch-findMany, promise-all-parallel, rsc-decimal-serialization]
key_files:
  created:
    - src/app/(app)/watchlist/page.tsx
    - src/components/watchlist-table.tsx
  modified:
    - src/components/app-shell.tsx
    - src/components/mobile-nav.tsx
decisions:
  - "[05-02]: WatchlistRow interface exported from watchlist-table.tsx stub — imported by page.tsx; Plan 05-03 fills in implementation"
  - "[05-02]: Watchlist page batch-fetches FundamentalsCache with single prisma.fundamentalsCache.findMany — no per-entry API calls"
  - "[05-02]: dividendYield serialized toFixed(6) before RSC boundary — display layer multiplies x100 for percentage"
metrics:
  duration: "~5 min"
  completed: "2026-02-25"
  tasks: 2
  files: 4
---

# Phase 5 Plan 02: Watchlist RSC Page and Nav Integration Summary

RSC watchlist page with compound data loading (entries+tags+fundamentals+prices in minimal queries), Watchlist nav link in desktop sidebar and mobile bottom nav, and WatchlistRow interface stub consumed by client table component.

## Tasks Completed

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Add Watchlist nav link to app-shell and mobile-nav | 87039b7 | src/components/app-shell.tsx, src/components/mobile-nav.tsx |
| 2 | Create /watchlist RSC page with compound data load | 6b1e75b | src/app/(app)/watchlist/page.tsx, src/components/watchlist-table.tsx |

## What Was Built

**Navigation (Task 1):**
- Added `Bookmark` icon import to both `app-shell.tsx` and `mobile-nav.tsx`
- Added `{ href: '/watchlist', label: 'Watchlist', icon: Bookmark }` to `navItems` array after Depots in both components

**Watchlist RSC Page (Task 2):**
- Auth guard using `auth.api.getSession` pattern consistent with depot page
- Loads watchlist entries with nested `stock` (name, currency) and `tags` (via WatchlistTag join) relations
- Batch-fetches `FundamentalsCache` for all tickers in one `prisma.fundamentalsCache.findMany` query
- Fetches live quotes via `Promise.all(tickers.map(getCachedQuote))` in parallel with fundamentals batch
- Serializes all `Decimal` fields via `.toFixed()` before RSC boundary (peRatio toFixed(2), dividendYield toFixed(6))
- Loads all user tags for tag filter strip and tag assignment UI
- Empty watchlist renders helpful prompt: "Your watchlist is empty. Add stocks to track them here."
- Disabled "Add Stock" button placeholder (Plan 05-03/04 implements it)

**WatchlistTable Stub (Task 2):**
- Exports `WatchlistRow` interface with all required fields (id, ticker, name, tags, currentPrice, currency, peRatio, dividendYield)
- Stub `WatchlistTable` component accepts `rows: WatchlistRow[]` and `allTags` props
- Renders loading placeholder — Plan 05-03 fills in the full client table implementation

## Deviations from Plan

None — plan executed exactly as written.

## Verification

Build completed without TypeScript errors. `/watchlist` route appears as dynamic (server-rendered) in Next.js build output. RSC uses exactly 3 DB queries max (entries+tags, fundamentalsCache batch, allTags) plus parallel getCachedQuote calls. No Prisma Decimal objects cross RSC boundary.

## Self-Check

- [x] `src/app/(app)/watchlist/page.tsx` — FOUND
- [x] `src/components/watchlist-table.tsx` — FOUND
- [x] `src/components/app-shell.tsx` contains `/watchlist` — FOUND
- [x] `src/components/mobile-nav.tsx` contains `/watchlist` — FOUND
- [x] Commit 87039b7 — nav changes
- [x] Commit 6b1e75b — watchlist page and stub

## Self-Check: PASSED
