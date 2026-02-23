---
phase: 02-stock-data-cache
plan: 02
subsystem: service
tags: [vitest, tdd, prisma, cache, stock-data, service-layer, typescript]

# Dependency graph
requires:
  - phase: 02-01
    provides: StockProvider interface + yahoo-finance2 + Finnhub providers
  - phase: 01-foundation
    provides: Prisma + SQLite DB with PriceCache + FundamentalsCache models
provides:
  - isPriceStale / isFundamentalsStale TTL checks (cache.ts)
  - writePriceCache / writeFundamentalsCache DB write helpers (cache.ts)
  - readLatestPrice / readFundamentals DB read helpers (cache.ts)
  - getCachedQuote / getCachedFundamentals cache-first service (service.ts)
  - vitest 4.x configured with @/ alias and src/ include scope
affects: [02-stock-data-cache, 03-portfolio-value, nightly-job]

# Tech tracking
tech-stack:
  added:
    - vitest 4.0.18 — test runner with globals, node environment, @/ alias
  patterns:
    - TDD RED-GREEN cycle: failing test commit -> implementation commit
    - vi.mock('@/lib/prisma') for pure unit tests — no real DB
    - vi.setSystemTime(NOW) for deterministic TTL boundary testing
    - Yahoo-first + Finnhub-fallback: catch on throw, not on null return
    - FK-first upsert: always upsert Stock before PriceCache or FundamentalsCache

key-files:
  created:
    - src/lib/stock/cache.ts
    - src/lib/stock/service.ts
    - src/lib/stock/__tests__/cache.test.ts
    - src/lib/stock/__tests__/service.test.ts
    - vitest.config.ts
  modified:
    - package.json
    - pnpm-lock.yaml
    - src/lib/stock/index.ts

key-decisions:
  - "PriceCache TTL uses `date` field (date-series table; query most recent entry ordered by date desc)"
  - "FundamentalsCache TTL uses `fetchedAt` field (single record per ticker — not a date series)"
  - "writePriceCache: close=quote.price, open/high/low/volume=null, currency=quote.currency??'USD'"
  - "FK upsert pattern: upsert Stock first before PriceCache or FundamentalsCache to avoid FK violation"
  - "vitest.config.ts include: ['src/**/*.test.ts'] to exclude .claude/tools .cjs test files"
  - "fetchQuoteWithFallback falls back on throw (not on null) — yahoo returning null is itself a valid result"

requirements-completed: [STOCK-02, STOCK-03]

# Metrics
duration: ~4min
completed: 2026-02-23
---

# Phase 02 Plan 02: DB Cache Layer and Cache-First Service Summary

**TTL-gated cache layer with prisma upsert helpers and cache-first service preventing redundant API calls — vitest TDD with 29 passing tests and zero TypeScript errors**

## Performance

- **Duration:** ~4 min
- **Started:** 2026-02-23T20:18:27Z
- **Completed:** 2026-02-23T20:22:23Z
- **Tasks:** 5 (vitest setup, RED cache, GREEN cache, RED service, GREEN service)
- **Files modified:** 8

## Accomplishments

- vitest 4.0.18 configured with globals, node environment, @/ path alias, and src/-scoped include
- cache.ts implements isPriceStale (24h TTL on `date` field), isFundamentalsStale (7-day TTL on `fetchedAt` field), writePriceCache (FK-first upsert, close=price, currency fallback), writeFundamentalsCache (FK-first upsert, all fields + fetchedAt=now), readLatestPrice, readFundamentals
- service.ts implements getCachedQuote and getCachedFundamentals with yahoo-first + finnhub-fallback fetch and DB write on cache miss; returns null on both-fail without throwing
- 19 cache tests + 10 service tests = 29 passing tests; pnpm tsc --noEmit zero errors

## Task Commits

| Task | Description | Commit |
|------|-------------|--------|
| 1 | vitest setup | `120e430` |
| 2 (RED) | failing cache.test.ts | `178f368` |
| 3 (GREEN) | cache.ts implementation | `e6c927c` |
| 4 (RED) | failing service.test.ts | `d95cba2` |
| 5 (GREEN) | service.ts implementation + vitest include fix | `4407a0a` |
| post | index.ts re-exports | `2068627` |

## Files Created/Modified

- `src/lib/stock/cache.ts` — TTL staleness checks + DB read/write helpers for PriceCache and FundamentalsCache
- `src/lib/stock/service.ts` — Public cache-first API: getCachedQuote(), getCachedFundamentals()
- `src/lib/stock/__tests__/cache.test.ts` — 19 unit tests for cache helpers
- `src/lib/stock/__tests__/service.test.ts` — 10 unit tests for service layer (cache hit, miss, fallback, null)
- `vitest.config.ts` — vitest config with @/ alias and src/-scoped include
- `package.json` — vitest devDependency + test/test:watch scripts
- `src/lib/stock/index.ts` — re-exports cache and service

## Decisions Made

- **PriceCache vs FundamentalsCache TTL fields are different:** PriceCache is a date-series table (one row per ticker per day); staleness is checked on the most-recent `date` entry. FundamentalsCache is a single "latest" record per ticker; staleness is checked on `fetchedAt`. This documented asymmetry in RESEARCH.md is enforced by the separate `isPriceStale` and `isFundamentalsStale` functions.
- **FK upsert pattern:** Both PriceCache and FundamentalsCache have a FK on `ticker` referencing the Stock table. The write helpers always `prisma.stock.upsert` before writing either cache table to prevent FK violations.
- **currency fallback is mandatory:** PriceCache.currency is NOT NULL in the schema. StockQuote.currency is `string | null`. The fallback `quote.currency ?? 'USD'` prevents Prisma constraint errors.
- **Fallback triggers on throw, not null:** `fetchQuoteWithFallback` catches exceptions from yahoo and falls to Finnhub. If yahoo returns null (valid — ticker not found), Finnhub is not called; null is returned directly. This matches the plan behavior.
- **vitest include scoped to src/:** The default vitest glob picked up `.claude/get-shit-done/bin/gsd-tools.test.cjs` which has no test suite. Scoped include to `src/**/*.test.ts` resolves this.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] vitest include scope prevents .cjs tools test false failure**
- **Found during:** Task 5 (first full test run)
- **Issue:** vitest default glob matched `.claude/get-shit-done/bin/gsd-tools.test.cjs` which has no test suite, causing `pnpm vitest run` to exit with failure even though all 29 src/ tests pass.
- **Fix:** Added `include: ['src/**/*.test.ts']` to vitest.config.ts test options
- **Files modified:** vitest.config.ts
- **Commit:** `4407a0a` (included in Task 5 commit)

**2. [Rule 1 - Bug] @vitest/globals does not exist as a separate package**
- **Found during:** Task 1 (vitest install)
- **Issue:** Plan's pre-step specified `pnpm add -D vitest @vitest/globals` but `@vitest/globals` is not in the npm registry (404). The `globals` feature is built into vitest itself — configure via `test.globals: true` in vitest.config.ts.
- **Fix:** Install only `vitest`; set `globals: true` in vitest.config.ts
- **Files modified:** vitest.config.ts
- **Commit:** `120e430`

---

**Total deviations:** 2 auto-fixed (1 blocking test runner issue, 1 incorrect package name in plan)
**Impact:** None — all required functionality implemented correctly.

## Self-Check: PASSED

- FOUND: src/lib/stock/cache.ts
- FOUND: src/lib/stock/service.ts
- FOUND: src/lib/stock/__tests__/cache.test.ts
- FOUND: src/lib/stock/__tests__/service.test.ts
- FOUND: vitest.config.ts
- FOUND commit 120e430 (Task 1)
- FOUND commit 178f368 (Task 2 RED)
- FOUND commit e6c927c (Task 3 GREEN)
- FOUND commit d95cba2 (Task 4 RED)
- FOUND commit 4407a0a (Task 5 GREEN)
- Tests: 29 passed (pnpm vitest run)
- TypeScript: zero errors (pnpm tsc --noEmit)

---
*Phase: 02-stock-data-cache*
*Completed: 2026-02-23*
