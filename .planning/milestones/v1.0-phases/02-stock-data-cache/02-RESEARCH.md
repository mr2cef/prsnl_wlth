# Phase 2: Stock Data Cache - Research

**Researched:** 2026-02-23
**Domain:** Financial data APIs, caching layer, background job scheduling, provider abstraction
**Confidence:** MEDIUM-HIGH (stack verified; rate limits and non-US coverage partially verified)

---

## Summary

Phase 2 must deliver reliable delayed price and fundamental data for global exchange stocks without exhausting free API rate limits. The core challenge is threefold: (1) the only no-key scraper option (yahoo-finance2) is unreliable, (2) free keyed APIs have tight daily limits (Alpha Vantage: 25/day; FMP free: US-only), and (3) non-US stocks routinely have incomplete fundamental data which must not crash the application.

The recommended architecture is a **provider abstraction layer** over `yahoo-finance2` (primary, no key required, global) with **Finnhub** as the keyed fallback for fundamentals (60 calls/minute free, global coverage including European and Canadian exchanges). All API calls route through a **DB-backed cache** (Prisma + SQLite, already in schema) with TTL-checked reads and a **nightly cron job** (Croner via `instrumentation.ts`) that batch-refreshes cached tickers. Validation errors from yahoo-finance2 are caught and partial data is stored rather than thrown.

The schema already has `Stock`, `PriceCache`, and `FundamentalsCache` models that match this design exactly. No schema changes are needed for core Phase 2 functionality. The `fetchedAt` / `lastUpdated` fields serve as the TTL check timestamps.

**Primary recommendation:** Build a `src/lib/stock/` provider abstraction with yahoo-finance2 as primary, Finnhub as secondary, and a nightly Croner job registered in `src/instrumentation.ts`.

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| STOCK-01 | App fetches delayed price and fundamental data from free APIs covering global exchanges | yahoo-finance2 (npm, no key) supports global exchanges via suffix notation (.DE, .PA, .TO, .L, etc.); Finnhub free tier supports global fundamentals at 60 calls/minute |
| STOCK-02 | Stock data is cached in DB with TTL to avoid API rate limit exhaustion | PriceCache + FundamentalsCache models exist in schema; `fetchedAt`/`lastUpdated` fields enable TTL checks; nightly Croner job refreshes stale entries |
| STOCK-03 | App gracefully handles missing data for non-US stocks (N/A display, no crashes) | yahoo-finance2 throws `FailedYahooValidationError` with `error.result` containing partial data; all fundamental fields are already nullable in schema (`Decimal?`, `BigInt?`) |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| yahoo-finance2 | ^3.13.0 | Primary data source: quotes, historical, fundamentals | No API key required; TypeScript-native; supports global exchange suffixes (.DE, .PA, .TO, .L etc.); actively maintained (v3.13.0 released 2026-01-24) |
| croner | ^10.0.0 | Nightly background job scheduler | Zero dependencies; TypeScript-native; prevents overlapping runs (`protect: true`); used by PM2/Uptime Kuma; Node.js 18+ support |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| finnhub (npm: finnhub) | ^1.x | Secondary/fallback data source: fundamentals, global exchanges | When yahoo-finance2 returns validation errors or empty fundamental data for a non-US ticker; Finnhub free tier = 60 calls/minute; requires API key |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| yahoo-finance2 | Alpha Vantage | AV free tier limited to 25 req/day — insufficient for even a small portfolio without aggressive caching |
| yahoo-finance2 | FMP free tier | FMP free tier is US-only — disqualified by project constraint (global exchanges required) |
| Croner | node-cron | node-cron lacks overlap protection and timezone support; Croner has zero dependencies and better TypeScript support |
| Croner | custom API route + external cron | External cron is unnecessary complexity for a self-hosted VPS; Croner in instrumentation.ts is the correct self-hosted pattern |

**Installation:**
```bash
pnpm add yahoo-finance2 croner finnhub
```

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   └── stock/
│       ├── provider.ts          # StockProvider interface
│       ├── yahoo-provider.ts    # yahoo-finance2 implementation
│       ├── finnhub-provider.ts  # Finnhub fallback implementation
│       ├── cache.ts             # DB cache read/write helpers (TTL logic)
│       ├── service.ts           # Public API: getQuote(), getFundamentals() — cache-first
│       └── index.ts             # Re-exports service functions
├── jobs/
│   └── refresh-stock-cache.ts   # Nightly job: fetch all active tickers and refresh stale entries
└── instrumentation.ts           # Registers Croner job on server startup (Node.js runtime only)
```

### Pattern 1: Provider Abstraction Interface

**What:** Define a `StockProvider` interface that both Yahoo and Finnhub implementations satisfy. The service layer calls the primary provider and falls back to the secondary on error.

**When to use:** Always — this is the decision pre-baked into STATE.md ("yfinance is unreliable; build provider abstraction layer from day one").

**Example:**
```typescript
// src/lib/stock/provider.ts
export interface StockQuote {
  ticker: string;
  price: number | null;
  currency: string | null;
  name: string | null;
}

export interface StockFundamentals {
  ticker: string;
  peRatio: number | null;
  pbRatio: number | null;
  evEbitda: number | null;
  debtEquity: number | null;
  dividendYield: number | null;
  eps: number | null;
  revenue: bigint | null;
  freeCashFlow: bigint | null;
  marketCap: bigint | null;
  sharesOutstanding: bigint | null;
  totalDebt: bigint | null;
  totalCash: bigint | null;
}

export interface StockProvider {
  getQuote(ticker: string): Promise<StockQuote | null>;
  getFundamentals(ticker: string): Promise<StockFundamentals | null>;
}
```

### Pattern 2: Cache-First Service

**What:** The public service functions check the DB cache first. On cache hit within TTL, return cached data. On cache miss or stale, fetch from provider, write to DB, return fresh data.

**TTL design:**
- Price cache: 24 hours (delayed data; value investing doesn't need intraday)
- Fundamentals cache: 7 days (quarterly earnings cycle; fundamentals change slowly)

**Example:**
```typescript
// src/lib/stock/service.ts
import { prisma } from '@/lib/prisma';
import { yahooProvider } from './yahoo-provider';
import { finnhubProvider } from './finnhub-provider';

const PRICE_TTL_MS = 24 * 60 * 60 * 1000;       // 24 hours
const FUNDAMENTALS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function getCachedQuote(ticker: string) {
  const cached = await prisma.priceCache.findFirst({
    where: { ticker },
    orderBy: { date: 'desc' },
  });
  const now = new Date();
  if (cached && now.getTime() - cached.date.getTime() < PRICE_TTL_MS) {
    return cached; // cache hit
  }
  // cache miss — fetch fresh
  const quote = await fetchQuoteWithFallback(ticker);
  if (quote) {
    await writePriceCache(ticker, quote);
  }
  return quote;
}

async function fetchQuoteWithFallback(ticker: string) {
  try {
    return await yahooProvider.getQuote(ticker);
  } catch {
    return await finnhubProvider.getQuote(ticker);
  }
}
```

### Pattern 3: Nightly Refresh Job via instrumentation.ts

**What:** Register a Croner job in `src/instrumentation.ts` that runs at 02:00 nightly (after markets close globally). The job queries all distinct tickers from the Transaction and WatchlistEntry tables and refreshes any stale cache entries.

**Why instrumentation.ts:** It is called once when the Next.js server process starts. For a self-hosted persistent server (not Vercel/serverless), the process runs continuously, so Croner jobs stay alive. This is the idiomatic Next.js pattern for startup side-effects.

**Example:**
```typescript
// src/instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Only run in Node.js runtime, not Edge
    const { startStockRefreshJob } = await import('./jobs/refresh-stock-cache');
    startStockRefreshJob();
  }
}
```

```typescript
// src/jobs/refresh-stock-cache.ts
import { Cron } from 'croner';

export function startStockRefreshJob() {
  Cron('0 2 * * *', { protect: true, timezone: 'Europe/Berlin' }, async () => {
    console.log('[stock-refresh] Starting nightly cache refresh');
    // 1. Fetch all active tickers from Transaction + WatchlistEntry
    // 2. For each ticker, check cache freshness
    // 3. Fetch stale tickers from providers (with delay between requests)
    // 4. Write results to PriceCache + FundamentalsCache
  });
}
```

### Pattern 4: Graceful Partial Data Handling

**What:** yahoo-finance2 throws `FailedYahooValidationError` for non-US tickers where some fields are absent. Catch the error, extract `error.result` (partial data), and map only the available fields to the DB. All fundamental fields in `FundamentalsCache` are already `Decimal?` / `BigInt?` (nullable), so storing partial data is schema-correct.

**Example:**
```typescript
// src/lib/stock/yahoo-provider.ts
import yahooFinance from 'yahoo-finance2';

export async function getYahooFundamentals(ticker: string) {
  let result;
  try {
    result = await yahooFinance.quoteSummary(ticker, {
      modules: ['financialData', 'defaultKeyStatistics', 'summaryDetail'],
    });
  } catch (err) {
    if (err instanceof yahooFinance.errors.FailedYahooValidationError) {
      // Partial data is still usable
      result = (err as any).result;
    } else {
      return null; // Network error or delisted — return null
    }
  }
  // Map available fields; all are optional
  return {
    peRatio: result?.summaryDetail?.trailingPE ?? null,
    pbRatio: result?.defaultKeyStatistics?.priceToBook ?? null,
    evEbitda: result?.defaultKeyStatistics?.enterpriseToEbitda ?? null,
    debtEquity: result?.financialData?.debtToEquity ?? null,
    dividendYield: result?.summaryDetail?.dividendYield ?? null,
    eps: result?.defaultKeyStatistics?.trailingEps ?? null,
    marketCap: result?.summaryDetail?.marketCap
      ? BigInt(Math.round(result.summaryDetail.marketCap))
      : null,
    // ... other fields
  };
}
```

### Anti-Patterns to Avoid

- **Direct API calls from route handlers:** All API calls MUST go through `src/lib/stock/service.ts`. Route handlers read from DB cache only. Calling yahoo-finance2 directly from a page load creates rate-limit risk and latency.
- **Storing derived state:** Do not store computed values (total portfolio value, P&L) in the stock cache. Cache only raw API data; computation happens in route handlers.
- **Tight nightly job loop without delay:** Refreshing 50+ tickers in a tight loop will trigger 429s from Yahoo. Add a 1-2 second delay between requests in the batch job.
- **Throwing on validation errors:** `FailedYahooValidationError` contains partial data. Never rethrow — always extract `error.result`.
- **Single provider without fallback:** yahoo-finance2 has broken twice in 2023-2024 (noted in STATE.md). The provider abstraction must be wired before production.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Cron/nightly job | Custom interval loop or setInterval | Croner | setInterval doesn't survive process restarts; Croner handles overlap prevention, error callbacks, and timezone support |
| Yahoo Finance data parsing | Custom HTTP fetch to yahoo.com | yahoo-finance2 | Yahoo Finance has no public API; HTML/JSON structure changes silently; yahoo-finance2 has 646 GitHub stars and active maintenance (v3.13.0 Jan 2026) |
| Schema validation for partial API responses | Custom null-checking | Catch FailedYahooValidationError + error.result | Library already handles Zod validation; error.result contains what was validatable |
| Rate limit management | Custom request queue | Delay between requests in batch job | Simple per-ticker delay (1-2s) is sufficient; for this small scale, a full queue library is over-engineering |

**Key insight:** Yahoo Finance has no official API. Any custom solution that hits Yahoo endpoints directly is fragile by definition. yahoo-finance2 is the ecosystem-standard approach and has a track record of adapting to Yahoo endpoint changes.

---

## Common Pitfalls

### Pitfall 1: yahoo-finance2 Rate Limit (429) in Batch Jobs
**What goes wrong:** Batch-fetching all portfolio tickers in a tight loop triggers 429 errors from Yahoo Finance, which has tightened rate limits significantly since November 2024. A portfolio with 20+ tickers can exhaust the limit in seconds.
**Why it happens:** yahoo-finance2 has no built-in rate limiting — callers are responsible.
**How to avoid:** Add `await new Promise(r => setTimeout(r, 1500))` (1.5 second delay) between ticker fetches in the nightly job. Process failed tickers with exponential backoff retry.
**Warning signs:** 429 errors in server logs during the nightly job; stale cache entries for some but not all tickers.

### Pitfall 2: FailedYahooValidationError Crashing the App
**What goes wrong:** Non-US stocks (German, French, Canadian) often return incomplete fundamental data. yahoo-finance2's Zod schema validation throws `FailedYahooValidationError` instead of returning partial data. If uncaught, this crashes the request.
**Why it happens:** Yahoo Finance often returns `null` or omits fields for non-US tickers that its schema expects to be present.
**How to avoid:** Always wrap `quoteSummary` calls in try/catch. Check `instanceof yahooFinance.errors.FailedYahooValidationError` and use `error.result` for partial data. Never rethrow this specific error.
**Warning signs:** 500 errors when loading portfolio pages with non-US stocks; "Failed Yahoo validation" in server error logs.

### Pitfall 3: FundamentalsCache fetchedAt vs. PriceCache date
**What goes wrong:** `FundamentalsCache` has `fetchedAt: DateTime` (not nullable) but `PriceCache` uses `date: DateTime` as the primary key (date-series). TTL logic must check different fields depending on which table is queried.
**Why it happens:** The two cache tables have different data models — price is a time series; fundamentals are a single "latest" record.
**How to avoid:** Price TTL = check the most recent `date` entry; Fundamentals TTL = check `fetchedAt`. Document this explicitly in `src/lib/stock/cache.ts`.
**Warning signs:** Stale fundamentals data served despite recent API fetches; price data not updating.

### Pitfall 4: Alpha Vantage Free Tier Exhaustion
**What goes wrong:** Using Alpha Vantage as the primary provider exhausts the 25 requests/day limit with just 5 tickers (price + fundamentals = 2 calls each, nightly job triggers daily).
**Why it happens:** 25 req/day is genuinely insufficient for a multi-stock portfolio with a nightly refresh job.
**How to avoid:** Do not use Alpha Vantage as a primary provider. Use it only as a last-resort fallback for specific missing data points. Prefer yahoo-finance2 (no key, no daily limit) and Finnhub (60 calls/minute, much more generous).
**Warning signs:** Alpha Vantage returning "Thank you for using Alpha Vantage! Our standard API rate limit is 25 requests per day" error responses.

### Pitfall 5: FMP Free Tier US-Only
**What goes wrong:** FMP free tier only covers US stocks. Attempting to fetch Frankfurt (SAP.DE) or Euronext (AIR.PA) fundamentals from FMP free tier returns empty or 403 responses.
**Why it happens:** FMP restricts international coverage to paid plans.
**How to avoid:** Never add FMP as a provider in this phase. It is explicitly disqualified for this project's global exchange requirement on the free tier.
**Warning signs:** Empty or error responses for all non-US tickers from FMP.

### Pitfall 6: instrumentation.ts Double Registration in Dev Mode
**What goes wrong:** In Next.js dev mode (`next dev`), the server may restart on file changes, causing `register()` to be called multiple times and registering duplicate Croner jobs.
**Why it happens:** Hot module reload in development triggers process restarts.
**How to avoid:** Guard job registration with a module-level flag: `let jobStarted = false; if (!jobStarted) { jobStarted = true; startStockRefreshJob(); }`. Alternatively, skip the job entirely in development with `if (process.env.NODE_ENV !== 'production') return;`.
**Warning signs:** Multiple "Starting nightly cache refresh" log lines in dev; duplicate API calls in dev logs.

---

## Code Examples

Verified patterns from official sources and confirmed behavior:

### yahoo-finance2: Quote Lookup with Exchange Suffix
```typescript
// Source: github.com/gadicc/yahoo-finance2 (v3.13.0)
import yahooFinance from 'yahoo-finance2';

// US stock
const usQuote = await yahooFinance.quote('AAPL');

// German stock (Frankfurt/Xetra)
const deQuote = await yahooFinance.quote('SAP.DE');

// French stock (Euronext Paris)
const frQuote = await yahooFinance.quote('AIR.PA');

// Canadian stock (TSX)
const caQuote = await yahooFinance.quote('RY.TO');
```

### yahoo-finance2: quoteSummary with Partial Data Handling
```typescript
// Source: github.com/gadicc/yahoo-finance2 docs + issue #839
import yahooFinance from 'yahoo-finance2';

async function getFundamentals(ticker: string) {
  let result: any = null;
  try {
    result = await yahooFinance.quoteSummary(ticker, {
      modules: ['financialData', 'defaultKeyStatistics', 'summaryDetail'],
    });
  } catch (err) {
    if (err instanceof yahooFinance.errors.FailedYahooValidationError) {
      result = (err as any).result; // partial data
    } else {
      return null; // network error or delisted
    }
  }
  if (!result) return null;

  return {
    peRatio: result.summaryDetail?.trailingPE ?? null,
    pbRatio: result.defaultKeyStatistics?.priceToBook ?? null,
    dividendYield: result.summaryDetail?.dividendYield ?? null,
    eps: result.defaultKeyStatistics?.trailingEps ?? null,
    marketCap: result.summaryDetail?.marketCap ?? null,
    // All fields are null-safe — missing fields become null in DB
  };
}
```

### Croner: Nightly Job with Overlap Protection
```typescript
// Source: croner.56k.guru (v10.0.0)
import { Cron } from 'croner';

export function startStockRefreshJob() {
  Cron(
    '0 2 * * *', // 02:00 nightly
    {
      protect: true,          // prevent overlapping runs
      timezone: 'Europe/Berlin', // ensures job runs after EU market close
      catch: (err: Error) => {
        console.error('[stock-refresh] Job failed:', err);
      },
    },
    async () => {
      console.log('[stock-refresh] Starting nightly cache refresh');
      // ... refresh logic
    }
  );
}
```

### instrumentation.ts: Register Cron on Server Start
```typescript
// Source: nextjs.org/docs/app/guides/instrumentation (v16.1.6)
// File: src/instrumentation.ts

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Guard against double-registration in dev
    const { startStockRefreshJob } = await import('./jobs/refresh-stock-cache');
    startStockRefreshJob();
  }
}
```

### Cache TTL Check Pattern (Prisma + SQLite)
```typescript
// Source: derived from Prisma docs patterns; schema already defines these fields
import { prisma } from '@/lib/prisma';

const PRICE_TTL_MS = 24 * 60 * 60 * 1000;
const FUNDAMENTALS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function isFundamentalsStale(ticker: string): Promise<boolean> {
  const cache = await prisma.fundamentalsCache.findUnique({
    where: { ticker },
    select: { fetchedAt: true },
  });
  if (!cache) return true; // no cache = stale
  return Date.now() - cache.fetchedAt.getTime() > FUNDAMENTALS_TTL_MS;
}

export async function isPriceStale(ticker: string): Promise<boolean> {
  const latest = await prisma.priceCache.findFirst({
    where: { ticker },
    orderBy: { date: 'desc' },
    select: { date: true },
  });
  if (!latest) return true;
  return Date.now() - latest.date.getTime() > PRICE_TTL_MS;
}
```

### Yahoo Finance Exchange Suffixes (Key Reference)
```
# Source: help.yahoo.com/kb/SLN2310.html (verified 2026-02-23)
Germany:
  Frankfurt:  .F
  Xetra:      .DE
  Stuttgart:  .SG
  Munich:     .MU

France:
  Euronext Paris: .PA

UK:
  London:     .L

Canada:
  TSX:        .TO
  TSX Venture: .V

Netherlands:
  Euronext Amsterdam: .AS

Belgium:
  Euronext Brussels: .BR

Switzerland:
  SIX:        .SW

Spain:
  Madrid:     .MC

Austria:
  Vienna:     .VI

Example usage:
  SAP.DE    → SAP SE on Xetra
  AIR.PA    → Airbus on Euronext Paris
  RY.TO     → Royal Bank of Canada on TSX
  VOD.L     → Vodafone on London Stock Exchange
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Python yfinance on server | yahoo-finance2 (TypeScript) in same Node.js process | ~2022 onwards | Eliminates separate Python process; TypeScript type safety; same runtime |
| node-cron for scheduled tasks | Croner (v10, OCPS 1.4 compliant) | 2024-2025 | Zero deps; overlap protection; timezone support; browser/Deno/Bun compatible |
| IEX Cloud (paid) | Finnhub free tier or yahho-finance2 | August 2024 (IEX shutdown) | IEX Cloud shut down Aug 31, 2024; Finnhub + yahoo-finance2 are the free replacements |
| Vercel Cron Jobs | instrumentation.ts + Croner | Next.js App Router era | Vercel-specific config not needed for self-hosted; instrumentation.ts is the canonical server-side startup hook |

**Deprecated/outdated:**
- IEX Cloud: Shut down August 31, 2024. Any tutorial referencing IEX Cloud is outdated.
- Alpha Vantage as primary provider: 25 req/day is too low for a portfolio with a nightly refresh job. Still viable for one-off lookups.
- FMP free tier for international stocks: Restricted to US-only on free tier. Disqualified.
- yfinance (Python): Not applicable in this Node.js/Next.js stack. yahoo-finance2 is the TypeScript equivalent.

---

## Open Questions

1. **Finnhub free tier non-US fundamentals availability**
   - What we know: Finnhub advertises "global fundamentals" and 60 calls/minute free. Used by German open-source projects (Portfolio Performance forum thread found).
   - What's unclear: Whether the Finnhub free tier specifically covers European exchange fundamentals (PE ratio, P/B etc.) or only US stocks for fundamentals. Pricing page returned 403 during research.
   - Recommendation: Sign up for Finnhub free API key during Phase 2 implementation and test with SAP.DE and AIR.PA before wiring as fallback. The STATE.md blocker says: "Verify yfinance against target exchanges (Xetra, Euronext, TSX) from VPS IP before committing."

2. **yahoo-finance2 rate limiting severity from VPS IP (not residential)**
   - What we know: Rate limiting has worsened since Nov 2024. ~950 tickers before 429s in tight loops. With delays, it is manageable.
   - What's unclear: Whether a VPS IP (known datacenter range) is more aggressively rate-limited than a residential IP.
   - Recommendation: Test from the actual VPS during Phase 2 before committing to yahoo-finance2 as the sole primary. This is explicitly flagged in STATE.md as a pre-commit blocker.

3. **Alpha Vantage fundamentals for non-US stocks on free tier**
   - What we know: Alpha Vantage covers 20+ global exchanges including European markets. Fundamentals endpoint exists. Free tier = 25 req/day.
   - What's unclear: Whether fundamentals (OVERVIEW endpoint) returns data for German/French/Canadian stocks on the free tier, or only prices.
   - Recommendation: Do not rely on Alpha Vantage at all in this phase given the 25 req/day limit. The limit is too low regardless of coverage.

---

## Sources

### Primary (HIGH confidence)
- `nextjs.org/docs/app/guides/instrumentation` — Verified instrumentation.ts pattern, `register()` called once on server start, Node.js runtime guard pattern. Version 16.1.6, last updated 2026-02-20.
- `help.yahoo.com/kb/SLN2310.html` — Verified Yahoo Finance exchange suffix list for global exchanges (.DE, .PA, .TO, .L, .AS, .BR, .SW, .VI, .MC, .F, .SG, .MU).
- `github.com/gadicc/yahoo-finance2` — Verified v3.13.0 released 2026-01-24; FailedYahooValidationError handling pattern; quoteSummary modules list.
- `croner.56k.guru` — Verified Croner API: `protect: true` for overlap prevention; timezone support; error callback pattern; v10.0.0 features.

### Secondary (MEDIUM confidence)
- `ksred.com` guide (2025) — Compared Finnhub (60 calls/min free), Alpha Vantage (25/day free), FMP; confirmed FMP better for US fundamentals, EODHD for global paid.
- WebSearch + multiple sources — Alpha Vantage free tier confirmed at 25 req/day, 5 req/min (consistent across 3+ sources).
- WebSearch + Medium article — FMP free tier confirmed US-only for international stocks (single source; could not access FMP docs directly due to 403s).
- `github.com/gadicc/yahoo-finance2/issues/839` + `issues/899` — Confirmed FailedYahooValidationError behavior for non-US stocks and partial result pattern.

### Tertiary (LOW confidence — flag for validation)
- Finnhub free tier = 60 calls/minute for fundamentals on European stocks: Confirmed rate limit figure from multiple sources, but European fundamentals specifically not verified on free tier (pricing page returned 403). Verify by testing with actual API key.
- FMP free tier US-only claim: Found in one detailed comparison article; could not verify directly from FMP docs. Treat as working assumption until tested.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — yahoo-finance2 v3.13.0 and Croner v10 verified via GitHub/npm; instrumentation.ts pattern verified from official Next.js docs
- Architecture: HIGH — DB schema already exists and matches this design; provider abstraction pattern is pre-decided in STATE.md
- Pitfalls: MEDIUM — Rate limiting severity from VPS IP unverified; non-US Finnhub fundamentals availability unverified
- API rate limits: MEDIUM — Alpha Vantage 25/day confirmed (multiple sources); Finnhub 60/min confirmed (multiple sources); FMP US-only claim partially verified

**Research date:** 2026-02-23
**Valid until:** 2026-03-23 (30 days; yahoo-finance2 endpoint changes could invalidate sooner)

**Critical pre-implementation verification (from STATE.md blockers):**
- Verify yahoo-finance2 works for SAP.DE, AIR.PA, and RY.TO from the actual VPS IP
- Verify Finnhub free tier returns fundamental data for at least one European stock (SAP.DE)
- Verify Alpha Vantage 25 req/day limit hasn't changed (figures from 2024 sources)
