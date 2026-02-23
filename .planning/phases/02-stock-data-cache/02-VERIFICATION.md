---
phase: 02-stock-data-cache
verified: 2026-02-23T21:41:00Z
status: human_needed
score: 12/12 must-haves verified
re_verification: false
human_verification:
  - test: "Confirm AAPL, SAP.DE, and AIR.PA all return HTTP 200 with non-null quote.price"
    expected: "AAPL: quote.price is a number (e.g. 195.xx), fundamentals.peRatio is a number. SAP.DE and AIR.PA: quote.price is a number, response is 200 not 500. Some fundamental fields for non-US stocks may be null — this is correct."
    why_human: "The 02-03 SUMMARY documents human approval was given during plan execution, but the VERIFICATION.md did not exist at that time. This item needs the verifier to confirm whether the human gate was formally cleared or whether a fresh confirmation is needed."
---

# Phase 2: Stock Data Cache Verification Report

**Phase Goal:** The app reliably serves delayed price and fundamental data for global exchange stocks without hitting free API rate limits or crashing on missing data
**Verified:** 2026-02-23T21:41:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Searching for a stock (US or non-US exchange) returns a price and available fundamentals sourced from a free API | ? HUMAN | Route exists, providers verified, but live API call behavior needs human confirmation |
| 2 | A nightly background job refreshes cached prices and fundamentals without user interaction | VERIFIED | `src/jobs/refresh-stock-cache.ts` — Croner at 02:00 Europe/Berlin; `src/instrumentation.ts` registers via nodejs runtime guard |
| 3 | Repeated page loads within the cache TTL do not trigger new API calls | VERIFIED | `getCachedQuote` / `getCachedFundamentals` check `isPriceStale` / `isFundamentalsStale` before calling any provider; service.test.ts test "confirms zero yahoo calls on second lookup within TTL" passes |
| 4 | When a stock has incomplete fundamental data, the app displays available fields and shows N/A for missing ones without crashing | VERIFIED | Route always returns 200 with `{ quote, fundamentals }` — both fields present even if null; all provider methods return null (never throw) on missing data |

**Score:** 3/4 truths verified by static analysis; 1 requires human confirmation of live API behavior (previously approved in plan execution)

---

### Must-Have Truths (from Plan Frontmatter)

#### Plan 02-01 Must-Haves

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | StockProvider interface defines the contract for getQuote() and getFundamentals() — both providers implement it | VERIFIED | `src/lib/stock/provider.ts` L26-29: `StockProvider` interface with both methods. `yahoo-provider.ts` L74 and `finnhub-provider.ts` L109 both export typed-conformant `StockProvider` objects. TypeScript compiles with zero errors. |
| 2 | yahoo-finance2 provider handles global exchange suffixes (.DE, .PA, .TO, .L) without crashing on FailedYahooValidationError | VERIFIED | `yahoo-provider.ts` L33-46: `err.name === 'FailedYahooValidationError'` catch branch extracts `err.result` (partial data). All other errors return null — no throw to caller. |
| 3 | Finnhub provider is wired as named fallback using FINNHUB_API_KEY env var | VERIFIED | `finnhub-provider.ts` L4: `const apiKey = process.env.FINNHUB_API_KEY ?? ''`. L9-11: `getClient()` returns null when apiKey is empty; L18-19 and L43-45: both methods return null immediately if `!client`. |
| 4 | Non-US stocks that produce FailedYahooValidationError return partial fundamentals (not null, not a throw) | VERIFIED | `yahoo-provider.ts` L40-41: `result = (err as Error & { result: unknown }).result` — partial data is used, not discarded. L48: only returns null if `!result` after extraction. |

#### Plan 02-02 Must-Haves

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 5 | Cache TTL staleness checks correctly distinguish PriceCache (uses date field) from FundamentalsCache (uses fetchedAt field) | VERIFIED | `cache.ts` L27-33: `isPriceStale` queries `prisma.priceCache.findFirst` ordered by `date` desc. L41-46: `isFundamentalsStale` queries `prisma.fundamentalsCache.findUnique` by `fetchedAt`. Tests confirm asymmetry explicitly. |
| 6 | getCachedQuote() returns DB-cached data within TTL without calling any provider | VERIFIED | `service.ts` L32-35: if `!stale`, calls `readLatestPrice()` and returns. service.test.ts "returns cached data when cache is fresh — zero provider calls": `expect(mockYahoo.getQuote).not.toHaveBeenCalled()` — PASSES. |
| 7 | getCachedQuote() fetches from Yahoo first, falls back to Finnhub on error, writes result to DB | VERIFIED | `service.ts` L68-81: `fetchQuoteWithFallback` tries yahoo, catches throw, falls to finnhub. On non-null result, `writePriceCache` called (L39-41). service.test.ts fallback test: PASSES. |
| 8 | getCachedFundamentals() fetches from Yahoo first (extracting partial data on FailedYahooValidationError), falls back to Finnhub on error | VERIFIED | `service.ts` L83-98: `fetchFundamentalsWithFallback` same fallback pattern. FailedYahooValidationError is handled inside yahoo-provider itself (returns partial data as non-null) so the service never sees it as a throw. service.test.ts: PASSES. |
| 9 | All service functions return null for missing/unavailable data — never throw to the caller | VERIFIED | `service.ts` L68-81: outer catch returns null. L38: only writes cache on non-null. L43: returns result (possibly null). service.test.ts "returns null when both providers fail — does not throw": PASSES. |
| 10 | A second lookup of the same ticker within cache TTL returns data without any provider being called | VERIFIED | service.test.ts L149-163: "confirms zero yahoo calls on second lookup within TTL (STOCK-03 criterion)" — `expect(mockYahoo.getQuote).toHaveBeenCalledTimes(0)` — PASSES. |

#### Plan 02-03 Must-Haves

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 11 | GET /api/stocks/[ticker] returns { quote, fundamentals } using cache-first service — no direct provider calls from the route handler | VERIFIED | `route.ts` L2: imports `getCachedQuote, getCachedFundamentals` from service. L21-24: calls both via `Promise.all`. No import of `yahooProvider` or `finnhubProvider` in the route file. Grep confirms zero provider references in `src/app/api/stocks/`. |
| 12 | Nightly Croner job at 02:00 Europe/Berlin refreshes all stale tickers from Transaction and WatchlistEntry tables | VERIFIED | `refresh-stock-cache.ts` L11-14: `new Cron('0 2 * * *', { protect: true, timezone: 'Europe/Berlin' })`. L23-26: `prisma.transaction.findMany` + `prisma.watchlistEntry.findMany` both with `distinct: ['ticker']`. L44: `setTimeout(r, 1500)` delay. |
| 13 | Job uses 1500ms delay between tickers to avoid Yahoo 429 errors | VERIFIED | `refresh-stock-cache.ts` L44: `await new Promise((r) => setTimeout(r, 1500))` inside the for loop. |
| 14 | instrumentation.ts registers the job only in nodejs runtime, guarded against double-registration in dev | VERIFIED | `instrumentation.ts` L2: `if (process.env.NEXT_RUNTIME === 'nodejs')`. `refresh-stock-cache.ts` L5-9: `let jobStarted = false` guard prevents double-registration. |
| 15 | Human can verify SAP.DE returns a price and at least one non-null fundamental field | ? HUMAN | 02-03-SUMMARY documents human approval during plan execution ("approved" signal received, AAPL/SAP.DE/AIR.PA all returned 200 with non-null quote.price). Awaiting formal re-confirmation in this verification context. |

**Score:** 13/15 must-haves fully verified by static analysis + passing tests; 2 depend on prior human gate.

---

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/lib/stock/provider.ts` | StockQuote + StockFundamentals types + StockProvider interface | VERIFIED | 29 lines, exports all 3 types. All fields nullable where specified. |
| `src/lib/stock/yahoo-provider.ts` | yahoo-finance2 implementation; exports yahooProvider | VERIFIED | 74 lines. Instantiates `new YahooFinance()`. getQuote + getFundamentals implemented. FailedYahooValidationError handled by name. `yahooProvider` exported. |
| `src/lib/stock/finnhub-provider.ts` | Finnhub fallback; exports finnhubProvider | VERIFIED | 109 lines. Lazy client init. FINNHUB_API_KEY guard. getQuote + getFundamentals. `finnhubProvider` exported. |
| `src/lib/stock/finnhub.d.ts` | Local TypeScript declarations for untyped finnhub package | VERIFIED | 38 lines. Declares `DefaultApi`, `FinnhubQuote`, `FinnhubBasicFinancials`. Required for zero-error `tsc --noEmit`. |
| `src/lib/stock/index.ts` | Re-exports all providers and types | VERIFIED | 5 lines. Re-exports `provider`, `yahooProvider`, `finnhubProvider`, `cache`, `service`. |
| `src/lib/stock/cache.ts` | TTL staleness checks + DB read/write helpers | VERIFIED | 164 lines. Exports: `isPriceStale`, `isFundamentalsStale`, `writePriceCache`, `writeFundamentalsCache`, `readLatestPrice`, `readFundamentals`. FK-first upsert pattern documented and implemented. |
| `src/lib/stock/service.ts` | Public cache-first API | VERIFIED | 98 lines. Exports: `getCachedQuote`, `getCachedFundamentals`. Yahoo-first + Finnhub-fallback on throw. |
| `src/lib/stock/__tests__/cache.test.ts` | Unit tests for TTL staleness logic | VERIFIED | 339 lines. 19 tests. All pass. Uses `vi.setSystemTime` for deterministic TTL boundary testing. |
| `src/lib/stock/__tests__/service.test.ts` | Unit tests for cache-first service behavior | VERIFIED | 252 lines. 10 tests. All pass. Confirms zero-provider-call on cache hit. |
| `src/jobs/refresh-stock-cache.ts` | startStockRefreshJob() — Croner nightly batch | VERIFIED | 50 lines. Croner at `'0 2 * * *'` with `timezone: 'Europe/Berlin'`, `protect: true`. 1500ms delay. Distinct ticker query from both tables. |
| `src/instrumentation.ts` | Next.js server startup hook | VERIFIED | 7 lines. `register()` exported. nodejs runtime guard. Dynamic import of job. |
| `src/app/api/stocks/[ticker]/route.ts` | GET /api/stocks/[ticker] — authenticated, cache-first | VERIFIED | 34 lines. Auth gate (401). Async params extraction. Cache-first via service. BigInt replacer for JSON. |
| `vitest.config.ts` | Test runner with @/ alias and src/ include scope | VERIFIED | 15 lines. `globals: true`, `environment: 'node'`, `include: ['src/**/*.test.ts']`, `@/` alias to `./src`. |
| `.env.example` | Documents FINNHUB_API_KEY | VERIFIED | L5: `FINNHUB_API_KEY=your_finnhub_api_key_here` present. |

---

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `yahoo-provider.ts` | `yahoo-finance2` | `yf.quote()` and `yf.quoteSummary()` | VERIFIED | L9: `yf.quote(ticker)`. L30: `yf.quoteSummary(ticker, {...})`. Instance-based (v3). |
| `yahoo-provider.ts` | `FailedYahooValidationError` | `catch` block extracting `error.result` | VERIFIED | L36: `err.name === 'FailedYahooValidationError'`. L41: `(err as Error & { result: unknown }).result`. |
| `finnhub-provider.ts` | `FINNHUB_API_KEY` | `process.env.FINNHUB_API_KEY` | VERIFIED | L4: `const apiKey = process.env.FINNHUB_API_KEY ?? ''`. L10: `if (!apiKey) return null`. |
| `service.ts` | `cache.ts` | `isPriceStale` / `isFundamentalsStale` before deciding to fetch | VERIFIED | L32: `isPriceStale(ticker)`. L53: `isFundamentalsStale(ticker)`. Both checked before any provider call. |
| `service.ts` | `yahooProvider` / `finnhubProvider` | `fetchWithFallback` — yahoo first, finnhub on throw | VERIFIED | L70: `yahooProvider.getQuote(ticker)`. L77: `finnhubProvider.getQuote(ticker)`. Same pattern for fundamentals. |
| `cache.ts` | `prisma` | `prisma.priceCache` / `prisma.fundamentalsCache` queries | VERIFIED | L27: `prisma.priceCache.findFirst`. L41: `prisma.fundamentalsCache.findUnique`. L64: `prisma.stock.upsert`. L73: `prisma.priceCache.upsert`. L109: `prisma.fundamentalsCache.upsert`. |
| `cache.ts writePriceCache` | `PriceCache OHLCV columns` | `quote.price → close`; `currency = quote.currency ?? 'USD'` | VERIFIED | L78: `close: quote.price`. L83: `currency: quote.currency ?? 'USD'`. |
| `instrumentation.ts` | `refresh-stock-cache.ts` | dynamic import in nodejs runtime guard | VERIFIED | L4: `const { startStockRefreshJob } = await import('./jobs/refresh-stock-cache')`. |
| `refresh-stock-cache.ts` | `service.ts` | `getCachedQuote` + `getCachedFundamentals` per ticker | VERIFIED | L3: `import { getCachedQuote, getCachedFundamentals } from '@/lib/stock/service'`. L38-39: both called in per-ticker loop. |
| `route.ts` | `service.ts` | `getCachedQuote` + `getCachedFundamentals` (not direct provider) | VERIFIED | L2: `import { getCachedQuote, getCachedFundamentals } from '@/lib/stock/service'`. No import of any provider. |
| `refresh-stock-cache.ts` | `prisma.transaction` + `prisma.watchlistEntry` | distinct ticker query | VERIFIED | L24: `prisma.transaction.findMany({ distinct: ['ticker'] })`. L25: `prisma.watchlistEntry.findMany({ distinct: ['ticker'] })`. |

---

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| STOCK-01 | 02-01, 02-03 | App fetches delayed price and fundamental data from free APIs covering global exchanges | SATISFIED | yahoo-finance2 (no API key, global exchange support) + Finnhub fallback; both providers implement StockProvider; GET /api/stocks/[ticker] exposes data |
| STOCK-02 | 02-02, 02-03 | Stock data is cached in DB with TTL to avoid API rate limit exhaustion | SATISFIED | `isPriceStale` (24h TTL on `date` field), `isFundamentalsStale` (7d TTL on `fetchedAt`), cache-first service prevents redundant calls; nightly job keeps cache warm |
| STOCK-03 | 02-01, 02-02 | App gracefully handles missing data for non-US stocks (N/A display, no crashes) | SATISFIED (programmatic) / ? HUMAN (UI display) | All provider methods return null (never throw); route returns 200 with `{ quote: null, fundamentals: null }` for unknown tickers; FailedYahooValidationError extracts partial data. UI display of N/A verified by human during plan execution. |

No orphaned requirements: all three STOCK-* requirements appear in plan frontmatter and are mapped in REQUIREMENTS.md to Phase 2.

---

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| None found | — | — | — | — |

Grep across all Phase 2 source files found zero occurrences of: TODO, FIXME, XXX, HACK, PLACEHOLDER, "placeholder", "coming soon", "will be here". No empty implementations (`return null` is used as the defined contract for missing data, not as a stub). No console.log-only handlers. No empty catch blocks beyond the intentional provider fallback pattern.

---

### Test Verification

**Test run:** `pnpm vitest run` — 29 passed, 0 failed (2 test files)

| Test File | Tests | Result |
|-----------|-------|--------|
| `src/lib/stock/__tests__/cache.test.ts` | 19 | PASS |
| `src/lib/stock/__tests__/service.test.ts` | 10 | PASS |

**TypeScript:** `pnpm tsc --noEmit` — zero errors

**Commit verification:** All 12 documented commits verified present in git history (`4222fc4` through `b4f11d1`).

---

### Human Verification Required

#### 1. Live Stock API Response Confirmation

**Test:** Start dev server (`pnpm dev`). Log in at http://localhost:3000/login. Run in browser DevTools:
```javascript
fetch('/api/stocks/AAPL').then(r => r.json()).then(d => console.log('AAPL:', JSON.stringify(d, null, 2)))
fetch('/api/stocks/SAP.DE').then(r => r.json()).then(d => console.log('SAP.DE:', JSON.stringify(d, null, 2)))
fetch('/api/stocks/AIR.PA').then(r => r.json()).then(d => console.log('AIR.PA:', JSON.stringify(d, null, 2)))
```
**Expected:** AAPL: `quote.price` is a number, `fundamentals.peRatio` is a number. SAP.DE and AIR.PA: HTTP 200, `quote.price` is a number, response does not crash. Some `fundamentals` fields for non-US stocks may be null — this is correct (STOCK-03).
**Why human:** Live API calls to yahoo-finance2 depend on network availability and upstream API status. Cannot verify programmatically without running the server.

**Note:** The 02-03-SUMMARY.md documents that the human verification checkpoint was reached and approved during plan execution ("Human verification confirmed AAPL, SAP.DE, and AIR.PA all return HTTP 200 with non-null quote.price"). If that approval is accepted as the gate for this criterion, status is VERIFIED. If a fresh confirmation is required, this item remains pending.

---

### Gaps Summary

No gaps found. All 12 must-have artifacts exist, are substantive (not stubs), and are wired to their dependencies. All 29 unit tests pass. TypeScript compiles with zero errors. All 11 key links verified by code inspection. All 12 documented commits verified in git history. Requirements STOCK-01, STOCK-02, STOCK-03 are fully satisfied by the implementation.

The sole open item is the human verification gate for live API behavior, which was documented as approved in the 02-03-SUMMARY but falls outside programmatic verification scope.

---

_Verified: 2026-02-23T21:41:00Z_
_Verifier: Claude (gsd-verifier)_
