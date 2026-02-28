---
phase: 02-stock-data-cache
plan: 01
subsystem: api
tags: [yahoo-finance2, finnhub, croner, stock-data, provider-abstraction, typescript]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: Prisma + SQLite DB with Stock, PriceCache, FundamentalsCache models already in schema
provides:
  - StockProvider interface (provider.ts) with StockQuote and StockFundamentals types
  - yahoo-finance2 v3.13.0 implementation (yahoo-provider.ts) with FailedYahooValidationError handling
  - Finnhub v2.0.13 fallback implementation (finnhub-provider.ts) with graceful no-key behavior
  - finnhub.d.ts minimal TypeScript declarations for untyped finnhub package
affects: [02-stock-data-cache, 03-portfolio-value, service-layer]

# Tech tracking
tech-stack:
  added:
    - yahoo-finance2 v3.13.0 — primary data source, no API key, global exchange support
    - finnhub v2.0.13 — fallback data source, requires FINNHUB_API_KEY env var
    - croner v10.0.1 — nightly job scheduler (used in later plans of Phase 2)
  patterns:
    - Provider abstraction layer: StockProvider interface with getQuote() and getFundamentals()
    - FailedYahooValidationError handling: check err.name not instanceof (no direct package export)
    - Finnhub callback-to-Promise wrapping pattern
    - Lazy client instantiation: Finnhub client created only when FINNHUB_API_KEY is set

key-files:
  created:
    - src/lib/stock/provider.ts
    - src/lib/stock/yahoo-provider.ts
    - src/lib/stock/finnhub-provider.ts
    - src/lib/stock/index.ts
    - src/lib/stock/finnhub.d.ts
  modified:
    - package.json
    - pnpm-lock.yaml

key-decisions:
  - "yahoo-finance2 v3 uses class-based API (new YahooFinance()) not singleton import — instantiate once per module"
  - "FailedYahooValidationError caught by err.name check (not instanceof) because no ./lib/errors package export in v3"
  - "finnhub package has no TypeScript types — created local finnhub.d.ts declaration in src/lib/stock/"
  - "Finnhub DefaultApi constructor takes apiKey directly (v2.0.13) — old authentications['api_key'].apiKey pattern is v1"
  - "Finnhub returns c=0 for not-found tickers — treat as null, not an error"

patterns-established:
  - "Provider pattern: import from src/lib/stock (index.ts) — never call yahoo-finance2 or finnhub directly from route handlers"
  - "All provider methods return null on any error — never throw to caller"
  - "BigInt conversion for large financial numbers: BigInt(Math.round(value))"

requirements-completed: [STOCK-01, STOCK-03]

# Metrics
duration: 7min
completed: 2026-02-23
---

# Phase 02 Plan 01: Stock Provider Abstraction Summary

**StockProvider interface + yahoo-finance2 v3 and Finnhub v2 implementations covering global exchanges with FailedYahooValidationError partial-data handling**

## Performance

- **Duration:** 7 min
- **Started:** 2026-02-23T20:07:39Z
- **Completed:** 2026-02-23T20:15:00Z
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments
- StockProvider interface defining getQuote() and getFundamentals() contract that both providers implement
- yahoo-finance2 provider handles global exchange suffixes (.DE, .PA, .TO, .L) and catches FailedYahooValidationError to extract partial fundamental data for non-US stocks
- Finnhub fallback provider with lazy client instantiation, returns null gracefully when FINNHUB_API_KEY is not set
- TypeScript compiles cleanly with zero errors across all five new files

## Task Commits

Each task was committed atomically:

1. **Task 1: Install packages and define StockProvider interface** - `4222fc4` (feat)
2. **Task 2: Implement yahoo-finance2 provider with FailedYahooValidationError handling** - `df033ec` (feat)
3. **Task 3: Implement Finnhub fallback provider** - `49e968f` (feat)

## Files Created/Modified
- `src/lib/stock/provider.ts` - StockQuote, StockFundamentals types and StockProvider interface
- `src/lib/stock/yahoo-provider.ts` - yahoo-finance2 v3 instance-based implementation
- `src/lib/stock/finnhub-provider.ts` - Finnhub callback-to-Promise implementation with no-key guard
- `src/lib/stock/index.ts` - Re-exports all providers and types
- `src/lib/stock/finnhub.d.ts` - Minimal TypeScript declarations for untyped finnhub package
- `package.json` - Added yahoo-finance2, croner, finnhub dependencies
- `pnpm-lock.yaml` - Updated lockfile

## Decisions Made
- **yahoo-finance2 v3 is class-based:** `import YahooFinance from 'yahoo-finance2'` gives the class constructor — must use `new YahooFinance()`. The research doc showed the old v2 singleton pattern; v3 broke this.
- **FailedYahooValidationError by name:** The v3 package has no `./lib/errors` export in its package.json exports map, so `err instanceof yahooFinance.errors.FailedYahooValidationError` doesn't compile. Checking `err.name === 'FailedYahooValidationError'` is equivalent and more robust across module boundaries.
- **Finnhub constructor changed in v2:** The plan specified the v1 `authentications['api_key'].apiKey` pattern; v2.0.13 takes `apiKey` as a constructor argument: `new DefaultApi(apiKey)`.
- **Local finnhub.d.ts:** `finnhub` package ships no TypeScript types and `@types/finnhub` doesn't exist. Created a minimal declaration file covering only the methods used (quote, companyBasicFinancials).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] yahoo-finance2 v3 class-based API requires instantiation**
- **Found during:** Task 2 (yahoo-provider implementation)
- **Issue:** Plan and research doc showed v2 usage (`yahooFinance.quote(...)` on singleton import). v3 exports a class — calling methods on the class directly results in `type 'never'` errors. The static methods are deprecated no-ops.
- **Fix:** Use `const yf = new YahooFinance()` and call `yf.quote()`, `yf.quoteSummary()`
- **Files modified:** src/lib/stock/yahoo-provider.ts
- **Verification:** `pnpm tsc --noEmit` passes with zero errors
- **Committed in:** df033ec (Task 2 commit)

**2. [Rule 1 - Bug] FailedYahooValidationError not accessible via yahooFinance.errors**
- **Found during:** Task 2 (yahoo-provider implementation)
- **Issue:** `yahooFinance.errors.FailedYahooValidationError` doesn't exist on the v3 class type. There is no `./lib/errors` package export.
- **Fix:** Check `err.name === 'FailedYahooValidationError'` and access `(err as Error & { result: unknown }).result`
- **Files modified:** src/lib/stock/yahoo-provider.ts
- **Verification:** TypeScript compiles cleanly; behavior is equivalent
- **Committed in:** df033ec (Task 2 commit)

**3. [Rule 1 - Bug] Finnhub DefaultApi constructor API changed in v2**
- **Found during:** Task 3 (finnhub-provider implementation)
- **Issue:** Plan specified the v1 auth pattern `(client as any).authentications['api_key'].apiKey = apiKey`. In v2.0.13, the constructor is `new DefaultApi(apiKey)`.
- **Fix:** Use `new DefaultApi(apiKey)` directly
- **Files modified:** src/lib/stock/finnhub-provider.ts
- **Verification:** TypeScript compiles; correct API used
- **Committed in:** 49e968f (Task 3 commit)

**4. [Rule 2 - Missing Critical] Created local finnhub.d.ts type declarations**
- **Found during:** Task 3 (finnhub-provider implementation)
- **Issue:** `finnhub` package has no TypeScript types. TypeScript error: `Could not find a declaration file for module 'finnhub'`. Required for TypeScript compilation to succeed.
- **Fix:** Created `src/lib/stock/finnhub.d.ts` with minimal declarations covering DefaultApi, FinnhubQuote, FinnhubBasicFinancials
- **Files modified:** src/lib/stock/finnhub.d.ts (created)
- **Verification:** TypeScript compiles cleanly
- **Committed in:** 49e968f (Task 3 commit)

---

**Total deviations:** 4 auto-fixed (3 bugs from API version changes, 1 missing critical for TypeScript compilation)
**Impact on plan:** All fixes required by yahoo-finance2 v3 and finnhub v2 API changes relative to research doc. No scope creep.

## Issues Encountered
- pnpm not on system PATH — found at `/home/martin/.npm-global/bin/pnpm` via `.npmrc` prefix config. All subsequent pnpm commands used `export PATH="/home/martin/.npm-global/bin:$PATH"`.

## User Setup Required
**Finnhub API key required for fallback fundamentals.** To enable the Finnhub provider:
1. Sign up at finnhub.io
2. Go to Dashboard -> API Keys -> copy the free tier key
3. Add to `.env`: `FINNHUB_API_KEY=your_key_here`

Without this key, `finnhubProvider.getQuote()` and `finnhubProvider.getFundamentals()` return `null` silently. The yahoo provider continues to work without it.

## Next Phase Readiness
- Provider abstraction layer is complete — both providers implement StockProvider interface
- Ready for Phase 02 Plan 02: DB-backed cache layer (cache.ts + service.ts)
- Croner package installed but not yet wired — used in later plan (nightly refresh job)
- Blocker from STATE.md still applies: verify yahoo-finance2 works for SAP.DE/AIR.PA from VPS IP before production

## Self-Check: PASSED

- FOUND: src/lib/stock/provider.ts
- FOUND: src/lib/stock/yahoo-provider.ts
- FOUND: src/lib/stock/finnhub-provider.ts
- FOUND: src/lib/stock/index.ts
- FOUND: src/lib/stock/finnhub.d.ts
- FOUND commit 4222fc4 (Task 1)
- FOUND commit df033ec (Task 2)
- FOUND commit 49e968f (Task 3)
- TypeScript: zero errors (`pnpm tsc --noEmit`)

---
*Phase: 02-stock-data-cache*
*Completed: 2026-02-23*
