---
phase: 02-stock-data-cache
plan: "03"
subsystem: api
tags: [croner, next-instrumentation, stock-api, cache-first, bigint-serialization]

# Dependency graph
requires:
  - phase: 02-stock-data-cache plan 01
    provides: StockProvider interface + yahoo-finance2 + Finnhub fallback implementations
  - phase: 02-stock-data-cache plan 02
    provides: DB cache helpers (PriceCache, FundamentalsCache), cache-first service (getCachedQuote, getCachedFundamentals)
provides:
  - "startStockRefreshJob() — Croner nightly batch refresh at 02:00 Europe/Berlin with 1500ms inter-ticker delay"
  - "register() in instrumentation.ts — Node.js-only startup hook that registers the cron job once, guarded against HMR double-registration"
  - "GET /api/stocks/[ticker] — authenticated, cache-first endpoint returning { quote, fundamentals } for any global exchange ticker"
affects:
  - phase-03-transactions
  - phase-04-holdings-kpi
  - phase-05-dcf
  - phase-06-performance-graph

# Tech tracking
tech-stack:
  added: [croner]
  patterns:
    - "Next.js instrumentation.ts as server-startup hook for background jobs (nodejs runtime guard)"
    - "Croner protect:true prevents overlapping nightly runs; timezone:Europe/Berlin ensures post-market-close execution"
    - "Cache-first API route: all data flows through service layer, never direct provider calls from route handlers"
    - "BigInt JSON serialization: NextResponse.json() cannot serialize Prisma BigInt — use new Response(JSON.stringify(..., bigint-replacer))"

key-files:
  created:
    - src/jobs/refresh-stock-cache.ts
    - src/instrumentation.ts
    - src/app/api/stocks/[ticker]/route.ts
  modified:
    - .env.example

key-decisions:
  - "Croner chosen over node-cron: protect:true prevents overlapping runs natively; timezone support is built-in"
  - "jobStarted boolean guard in refresh-stock-cache.ts prevents double-registration under Next.js dev HMR hot reload"
  - "BigInt serialization fix: NextResponse.json() silently drops BigInt fields — replaced with new Response(JSON.stringify(data, bigint-replacer)) to serialize as strings"
  - "Route returns 200 with null quote/fundamentals on cache miss (STOCK-03 graceful N/A pattern) — no 404 or 500 for unknown tickers"

patterns-established:
  - "Instrumentation pattern: Next.js 15+/16 instrumentation.ts register() with NEXT_RUNTIME === 'nodejs' guard — use for all server-startup side effects"
  - "Stock API route pattern: auth gate first, async params extraction, cache-first service call, Response.json with BigInt replacer"

requirements-completed: [STOCK-01, STOCK-02, STOCK-03]

# Metrics
duration: ~35min
completed: 2026-02-23
---

# Phase 2 Plan 03: Nightly Refresh Job + Stock API Route Summary

**Croner nightly batch refresh job registered via Next.js instrumentation.ts startup hook, plus authenticated cache-first GET /api/stocks/[ticker] endpoint — completing the full Phase 2 stock data cache delivery**

## Performance

- **Duration:** ~35 min (including human verify)
- **Started:** 2026-02-23
- **Completed:** 2026-02-23
- **Tasks:** 3 (2 auto + 1 human-verify)
- **Files modified:** 4

## Accomplishments

- Nightly Croner job at 02:00 Europe/Berlin collects distinct tickers from Transaction + WatchlistEntry tables and refreshes cache with 1500ms inter-ticker delay to prevent Yahoo 429 errors
- Next.js instrumentation.ts wired as server-startup hook — registers job exactly once in nodejs runtime, guarded against HMR double-registration with `jobStarted` boolean
- GET /api/stocks/[ticker] endpoint: authenticated (401 if no session), cache-first (never calls providers directly from route), returns `{ quote, fundamentals }` with graceful null for missing data (STOCK-03)
- Human verification confirmed AAPL, SAP.DE, and AIR.PA all return HTTP 200 with non-null quote.price; unauthenticated requests return 401
- BigInt serialization bug caught and fixed during verification — Prisma returns BigInt fields that NextResponse.json() silently drops

## Task Commits

Each task was committed atomically:

1. **Task 1: Nightly refresh job + instrumentation.ts** - `dd8dfa0` (feat)
2. **Task 2: GET /api/stocks/[ticker] route** - `f24db66` (feat)
3. **BigInt deviation fix: serialize BigInt in API response** - `b4f11d1` (fix)
4. **Task 3: Human verification** - approved (no code commit)

**Plan metadata:** TBD (docs commit)

## Files Created/Modified

- `src/jobs/refresh-stock-cache.ts` - Croner nightly job: distinct ticker query, per-ticker cache refresh, 1500ms delay, error isolation per ticker
- `src/instrumentation.ts` - Next.js server-startup hook: dynamic import of job in nodejs runtime only, guarded against double-registration
- `src/app/api/stocks/[ticker]/route.ts` - Authenticated cache-first stock lookup endpoint with BigInt-safe JSON serialization
- `.env.example` - Added FINNHUB_API_KEY documentation entry

## Decisions Made

- **Croner over node-cron:** `protect: true` flag prevents overlapping runs natively; `timezone: 'Europe/Berlin'` is built-in; no additional wrapper needed.
- **jobStarted boolean guard:** Next.js dev HMR can call `register()` multiple times — the guard prevents duplicate Croner jobs without needing any external singleton pattern.
- **BigInt replacer in JSON.stringify:** `NextResponse.json()` uses `JSON.stringify` which throws on BigInt. Used `new Response(JSON.stringify(data, (_key, val) => typeof val === 'bigint' ? val.toString() : val))` as the fix.
- **Cache-first route returns 200 for unknown tickers:** Consistent with STOCK-03 — missing data is not an error; the UI shows N/A. A 404 would imply the ticker is invalid rather than uncached.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] BigInt serialization failure in GET /api/stocks/[ticker] response**
- **Found during:** Task 3 (human-verify) — response was returning truncated/malformed JSON for some fields
- **Issue:** Prisma's `FundamentalsCache` model contains BigInt fields (e.g., `sharesOutstanding`). `NextResponse.json()` calls `JSON.stringify()` internally, which cannot serialize BigInt values and either throws or silently drops the field.
- **Fix:** Replaced `NextResponse.json({ quote, fundamentals })` with `new Response(JSON.stringify({ quote, fundamentals }, (_key, val) => typeof val === 'bigint' ? val.toString() : val), { status: 200, headers: { 'Content-Type': 'application/json' } })`
- **Files modified:** `src/app/api/stocks/[ticker]/route.ts`
- **Verification:** All three tickers (AAPL, SAP.DE, AIR.PA) returned complete JSON responses with `quote.price` non-null after fix
- **Committed in:** `b4f11d1` (separate fix commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Fix was required for correct JSON serialization. No scope creep.

## Issues Encountered

- BigInt serialization was a silent failure — `NextResponse.json()` does not warn about BigInt fields; they are simply absent from the serialized output. The pattern of using `new Response(JSON.stringify(...))` with a replacer function should be applied to any future route that queries PriceCache or FundamentalsCache models.

## User Setup Required

None — FINNHUB_API_KEY is already documented in `.env.example` from Plan 01. The key must be set in `.env.local` for the Finnhub fallback provider to function; the app degrades gracefully (yahoo-finance2 primary) if it is absent.

## Next Phase Readiness

- Phase 2 complete: provider abstraction, DB cache with TTL, cache-first service, nightly refresh job, and stock lookup API are all in place
- GET /api/stocks/[ticker] is the canonical entry point for all stock data in subsequent phases — Phase 3 (Transactions) and Phase 4 (Holdings & KPI) should use this endpoint or the service layer directly
- BigInt replacer pattern must be applied to any future route querying FundamentalsCache

---
*Phase: 02-stock-data-cache*
*Completed: 2026-02-23*
