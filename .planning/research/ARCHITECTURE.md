# Architecture Research

**Domain:** Depot Manager v1.1 — analytics integration into existing Next.js 16 / Prisma / SQLite app
**Researched:** 2026-02-25
**Confidence:** HIGH — derived entirely from direct codebase inspection

---

## Existing Architecture (v1.0 Baseline)

### System Overview

```
┌────────────────────────────────────────────────────────────────────┐
│                   Next.js 16 App Router                            │
│                                                                    │
│  ┌────────────────────────────────────────────────────────────┐    │
│  │  Server Components (RSC) — reads Prisma directly           │    │
│  │  app/(app)/depots/[id]/page.tsx  (main orchestrator)       │    │
│  └───────────────────┬────────────────────────────────────────┘    │
│                      │ serializes plain strings before boundary    │
│  ┌───────────────────▼────────────────────────────────────────┐    │
│  │  Pure Computation Layer (zero I/O)                         │    │
│  │  lib/holdings.ts: computeHoldings() · computeCashBalance() │    │
│  └───────────────────┬────────────────────────────────────────┘    │
│                      │                                             │
│  ┌───────────────────▼────────────────────────────────────────┐    │
│  │  Stock Service Layer (cache-first, never throws)           │    │
│  │  lib/stock/service.ts:                                     │    │
│  │    getCachedQuote()  ·  getCachedFundamentals()            │    │
│  └───────────────────┬────────────────────────────────────────┘    │
│                      │                                             │
│  ┌───────────────────▼────────────────────────────────────────┐    │
│  │  Route Handlers — mutations only                           │    │
│  │  /api/depots  ·  /api/depots/[id]/transactions             │    │
│  │  /api/stocks/search  ·  /api/stocks/[ticker]               │    │
│  └────────────────────────────────────────────────────────────┘    │
├────────────────────────────────────────────────────────────────────┤
│                   SQLite via Prisma                                 │
│                                                                    │
│  ┌──────────────┐  ┌───────────────────┐  ┌──────────────────┐    │
│  │  PriceCache  │  │ FundamentalsCache  │  │  Transaction     │    │
│  │ (date-series)│  │ (1 row per ticker) │  │  (WACB log)      │    │
│  └──────────────┘  └───────────────────┘  └──────────────────┘    │
│                                                                    │
│  ┌──────────────┐  ┌────────────────┐  ┌──────────────────────┐   │
│  │DepotSnapshot │  │  WatchlistEntry │  │  DcfOverride         │   │
│  │ (schema only)│  │  (schema only)  │  │  (schema only)       │   │
│  └──────────────┘  └────────────────┘  └──────────────────────┘   │
│                                                                    │
│  ┌──────────────┐  ┌──────────────────────────────────────────┐   │
│  │  Dividend    │  │  Tag / WatchlistTag                      │   │
│  │ (schema only)│  │  (schema only)                           │   │
│  └──────────────┘  └──────────────────────────────────────────┘   │
├────────────────────────────────────────────────────────────────────┤
│                   Background (Croner, via instrumentation.ts)      │
│  refresh-stock-cache job — nightly 02:00 Europe/Berlin             │
│  Refreshes: all tickers from Transaction + WatchlistEntry          │
└────────────────────────────────────────────────────────────────────┘
```

**Critical observation:** The v1.1 DB schema is already migrated. `DepotSnapshot`, `WatchlistEntry`, `DcfOverride`, `Tag`, `WatchlistTag`, and `Dividend` tables exist in `prisma/schema.prisma`. The entire v1.1 gap is at the application layer — no pages, service functions, route handlers, or computations exist yet for these tables.

### Component Responsibilities

| Component | File | What it does |
|-----------|------|-------------|
| Depot page (RSC) | `app/(app)/depots/[id]/page.tsx` | Orchestrates all data fetch + computation + RSC boundary serialization |
| computeHoldings | `lib/holdings.ts` | Pure WACB replay: transactions → holdings map |
| computeCashBalance | `lib/holdings.ts` | Pure cash flow sum: transactions → Decimal |
| getCachedQuote | `lib/stock/service.ts` | Cache-first price (Yahoo → Finnhub fallback) |
| getCachedFundamentals | `lib/stock/service.ts` | Cache-first fundamentals (Yahoo → Finnhub fallback) |
| writePriceCache / writeFundamentalsCache | `lib/stock/cache.ts` | DB upsert with TTL guard |
| HoldingsTable | `components/holdings-table.tsx` | Client component: renders serialized HoldingRow[] |
| refresh-stock-cache job | `jobs/refresh-stock-cache.ts` | Nightly batch: refreshes all held + watchlisted tickers |

---

## v1.1 Feature Integration Analysis

### Feature 1: KPIs per Holding

**Integration classification:** Extend existing data flow — minimal surface change.

`FundamentalsCache` already stores P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA. The depot page already calls `getCachedFundamentals` exists in the service layer. The gap: the depot page does not call it, and `HoldingsTable` does not render KPI columns.

**Data flow change:**

```
BEFORE:
  Depot page RSC
    → computeHoldings()
    → getCachedQuote() per ticker (parallel)
    → serialize → HoldingsTable

AFTER (additions in [brackets]):
  Depot page RSC
    → computeHoldings()
    → getCachedQuote() per ticker (parallel)
    → [getCachedFundamentals() per ticker (parallel — same Promise.all)]
    → serialize + [add KPI fields as string | null]
    → HoldingsTable [add KPI columns with N/A fallback]
```

**Files modified:** 2 files only.
- `app/(app)/depots/[id]/page.tsx` — add parallel fundamentals fetches; extend HoldingRow serialization
- `components/holdings-table.tsx` — extend `HoldingRow` interface; add KPI columns

**New files:** None. KPIs are arithmetic identity — `peRatio` from `FundamentalsCache` IS P/E. No new computation function needed.

**Graceful N/A pattern:** All `FundamentalsCache` fields are `Decimal?` (nullable). Serialize as `string | null`; render `"N/A"` on null. This pattern is already established for `currentPrice`.

---

### Feature 2: DCF Intrinsic Value Calculator

**Integration classification:** New standalone feature. New pure function + new page + new route handler.

`DcfOverride` schema:
```
DcfOverride { userId, ticker, growthRate1, growthRate2, discountRate, projectionYears, notes }
  @@unique([userId, ticker])
```

**New pieces required:**

**`lib/dcf.ts`** — pure function, zero I/O. Input: FCF-per-share, growth rates, discount rate, projection years. Output: intrinsic value per share + margin-of-safety levels. Fully testable without mocking.

**`app/(app)/dcf/[ticker]/page.tsx`** — RSC wrapper. Calls `getCachedFundamentals(ticker)` and `prisma.dcfOverride.findUnique({ where: { userId, ticker } })`. Derives auto-populated defaults from fundamentals. Merges with user's saved overrides (user wins). Passes merged values to `DcfCalculator`.

**`app/api/dcf/[ticker]/route.ts`** — GET (read saved override) + POST/PATCH (upsert DcfOverride). Auth-gated. Standard mutation route handler pattern consistent with v1.0.

**`components/dcf-calculator.tsx`** — client component. Form with sliders/inputs pre-filled from merged values. Live re-runs `computeDcf()` on every change (client-side — no server call). Save button calls route handler. `router.refresh()` after save (RSC re-fetch pattern).

**Data flow:**

```
User opens /dcf/[ticker]:
  RSC: getCachedFundamentals(ticker)
     + prisma.dcfOverride.findUnique(userId, ticker)
       ↓
  Derive auto-defaults from fundamentals
  Merge with saved overrides (user wins)
       ↓
  DcfCalculator (client component)
    User adjusts sliders
    → computeDcf() executes client-side on every change (instant)
    → Save → POST /api/dcf/[ticker] → prisma.dcfOverride.upsert
              → router.refresh()
```

**Where DCF is accessible:** Add a link per holding row in HoldingsTable to `/dcf/[ticker]`. Page is standalone and bookmarkable — also useful for watchlist stocks not yet in any depot.

---

### Feature 3: Performance Graph

**Integration classification:** New background writer + new chart component. Requires nightly job extension.

**The core problem:** Historical market value is not stored. `PriceCache` is a date series, but no record of daily holdings state exists. Computing historical values by replaying the transaction log against historical prices is feasible but will have data gaps (prices only exist from when the app started running).

**Recommended approach — snapshot-forward:** Write one `DepotSnapshot` record per depot per night. Schema:
```
DepotSnapshot { depotId, date, investedCapital, marketValue, currency }
  @@unique([depotId, date])
```

Data accumulates from v1.1 launch forward. No backfill needed. Show a clear "No history yet" empty state until at least one snapshot exists.

**New pieces required:**

**`lib/snapshots.ts`** — `writeDepotSnapshot(depotId, date)`. Loads transactions, runs `computeHoldings()`, reads latest prices from `PriceCache` (already populated by the nightly price refresh that runs before this), computes `marketValue = sum(qty * price) + cashBalance`, computes `investedCapital = sum of all CASH_IN transactions` (real money deposited). Upserts one `DepotSnapshot` row.

**Nightly job extension** (`jobs/refresh-stock-cache.ts`) — after the existing ticker refresh loop, iterate `prisma.depot.findMany()` and call `writeDepotSnapshot(depotId)` per depot. Prices will be fresh (just updated in the loop above), so snapshot values will be accurate.

**`app/(app)/depots/[id]/page.tsx` addition** — RSC fetches `prisma.depotSnapshot.findMany({ where: { depotId }, orderBy: { date: 'asc' } })`. Serializes and passes to `PerformanceChart`.

**`components/performance-chart.tsx`** — client component. Two-line chart: `investedCapital` (blue/neutral) vs `marketValue` (green/red depending on relative position). Use Recharts — already in the shadcn ecosystem and commonly bundled with shadcn chart components.

**`investedCapital` definition:** Sum of all `CASH_IN` transaction amounts. This represents real money the user deposited, excluding proceeds from selling stocks or dividends received. Makes the chart answer "what did you put in vs. what is it worth now."

**Data flow:**

```
Nightly job (02:00):
  [existing] Refresh prices for all tickers
  [new] Per depot: writeDepotSnapshot(depotId)
    → computeHoldings() + PriceCache lookup + computeCashBalance()
    → prisma.depotSnapshot.upsert({ date: today, investedCapital, marketValue })

User views depot page:
  RSC: prisma.depotSnapshot.findMany (depotId, ASC)
     → serialize → PerformanceChart (client component)
```

---

### Feature 4: Dividend Calendar

**Integration classification:** New provider capability + nightly job extension + new read page.

`Dividend` schema:
```
Dividend { ticker, exDate, payDate?, amount, currency, source }
  @@id([ticker, exDate])
```
`source` distinguishes "received" (from user's own DIVIDEND transactions) from "announced" (fetched from Yahoo).

**New pieces required:**

**`lib/stock/provider.ts` extension** — add `getDividends(ticker): Promise<DividendData[]>` to `StockProvider` interface.

**`lib/stock/yahoo-provider.ts` extension** — implement `getDividends(ticker)`. Yahoo Finance `quoteSummary` with `calendarEvents` module returns upcoming `exDividendDate` and `dividendRate`. The `dividendsHistory` module returns historical dividends.

**`lib/stock/cache.ts` addition** — add `writeDividends(ticker, dividends[])`: upserts `Dividend` rows with `source = "announced"`. Uses `@@id([ticker, exDate])` for conflict handling.

**Nightly job extension** — after the price/fundamentals refresh per ticker, add a `getDividends(ticker)` call and `writeDividends()`. Same 1500ms rate limit delay already applies.

**`app/(app)/dividends/page.tsx`** — RSC. Gathers the user's currently held tickers across all their depots (load all depot transactions, run `computeHoldings()` per depot, collect unique tickers). Queries `prisma.dividend.findMany({ where: { ticker: { in: heldTickers }, exDate: { gte: today } }, orderBy: { exDate: 'asc' } })`.

**`components/dividend-calendar.tsx`** — client component. Groups upcoming dividends by month. Shows: ticker, name, ex-date, pay-date, amount, currency. No mutations.

**Data flow:**

```
Nightly job:
  Per ticker → yahooProvider.getDividends(ticker) → writeDividends()
    → prisma.dividend.upsert (source = "announced")

User views /dividends:
  RSC: load all depots → computeHoldings per depot → unique tickers
     → prisma.dividend.findMany (ticker IN held, exDate >= today, ASC)
     → DividendCalendar (client component)
```

**Graceful degradation:** If Yahoo returns no forward dividend data (non-dividend stock, or data unavailable), no `Dividend` rows exist for that ticker. The calendar simply omits it. No error state.

---

### Feature 5: Watchlist

**Integration classification:** New standalone feature. New CRUD routes + new page. Nightly job already handles it.

Schema:
```
WatchlistEntry { userId, ticker, notes, addedAt }  @@unique([userId, ticker])
Tag { userId, name }  @@unique([userId, name])
WatchlistTag { entryId, tagId }  @@id([entryId, tagId])
```

**New route handlers (mutations):**
- `POST /api/watchlist` — add ticker (upsert `WatchlistEntry` + `Stock` FK)
- `DELETE /api/watchlist/[ticker]` — remove entry (WatchlistTag cascades via Prisma)
- `POST /api/watchlist/[ticker]/tags` — upsert `Tag` + create `WatchlistTag`
- `DELETE /api/watchlist/[ticker]/tags/[tagId]` — remove tag
- `PATCH /api/watchlist/[ticker]` — update notes

**`app/(app)/watchlist/page.tsx`** — RSC. Queries `prisma.watchlistEntry.findMany({ where: { userId }, include: { tags: { include: { tag: true } }, stock: true } })`. For each entry, reads latest price from `PriceCache` directly (no staleness needed — page just shows what's cached) and KPIs from `FundamentalsCache`. Serializes and passes to `WatchlistTable`.

**`components/watchlist-table.tsx`** — client component. Shows ticker, name, current price, KPIs, tags (as badges), notes. Tag filter in header narrows rows client-side. Delete button and notes edit inline.

**`components/add-to-watchlist-dialog.tsx`** — reuses existing `TickerSearchInput` component for ticker discovery. Adds notes field and initial tag input.

**Nightly job (no change needed):** `refresh-stock-cache.ts` already queries `prisma.watchlistEntry.findMany` for tickers and includes them in the nightly refresh loop. The watchlist tickers get prices and fundamentals refreshed automatically.

**Data flow:**

```
User adds stock:
  AddToWatchlistDialog → POST /api/watchlist
    → prisma.stock.upsert (FK) + prisma.watchlistEntry.create
    → router.refresh() → RSC re-runs

User tags stock:
  Inline tag input → POST /api/watchlist/[ticker]/tags
    → prisma.tag.upsert + prisma.watchlistTag.create
    → router.refresh()

User views /watchlist:
  RSC: prisma.watchlistEntry + include tags + stock
     → PriceCache direct read + FundamentalsCache direct read per ticker
     → WatchlistTable (client component)
```

---

## Recommended Project Structure (v1.1 changes only)

```
src/
├── app/
│   ├── (app)/
│   │   ├── depots/[id]/
│   │   │   └── page.tsx              MODIFY: add KPI fetches + PerformanceChart
│   │   ├── dcf/
│   │   │   └── [ticker]/
│   │   │       └── page.tsx          NEW: DCF calculator RSC wrapper
│   │   ├── dividends/
│   │   │   └── page.tsx              NEW: Dividend calendar RSC page
│   │   └── watchlist/
│   │       └── page.tsx              NEW: Watchlist RSC page
│   └── api/
│       ├── dcf/
│       │   └── [ticker]/
│       │       └── route.ts          NEW: GET + POST DcfOverride
│       └── watchlist/
│           ├── route.ts              NEW: POST (add entry)
│           └── [ticker]/
│               ├── route.ts          NEW: DELETE + PATCH
│               └── tags/
│                   ├── route.ts      NEW: POST (add tag)
│                   └── [tagId]/
│                       └── route.ts  NEW: DELETE (remove tag)
├── components/
│   ├── holdings-table.tsx            MODIFY: add KPI columns to HoldingRow + table
│   ├── performance-chart.tsx         NEW: two-line Recharts chart
│   ├── dcf-calculator.tsx            NEW: interactive form + live compute + save
│   ├── dividend-calendar.tsx         NEW: grouped by month
│   ├── watchlist-table.tsx           NEW: table with tag filter
│   └── add-to-watchlist-dialog.tsx   NEW: reuses TickerSearchInput
└── lib/
    ├── holdings.ts                   NO CHANGE (pure functions stay as-is)
    ├── dcf.ts                        NEW: computeDcf() pure function
    ├── snapshots.ts                  NEW: writeDepotSnapshot()
    └── stock/
        ├── provider.ts               MODIFY: add getDividends() to StockProvider interface
        ├── yahoo-provider.ts         MODIFY: implement getDividends()
        ├── cache.ts                  MODIFY: add writeDividends() write helper
        └── service.ts                MODIFY: add getCachedDividends() (optional)

jobs/
└── refresh-stock-cache.ts            MODIFY: add snapshot writing + dividend fetching
```

---

## Architectural Patterns

### Pattern 1: RSC Orchestration with Strict Boundary Serialization

**What:** RSC pages fetch all data, run all computation, then serialize everything to plain primitives (`string | null`, `number | null`) before passing to client components. No `Decimal` objects, no Prisma model instances cross the RSC/Client boundary.

**When to use:** Every new v1.1 page follows this pattern. The depot page is the template.

**Trade-offs:** Serialization code in pages is slightly verbose. Benefit: client components are simple, type-safe, and fast. No client-side fetching for initial render. No hydration mismatches.

**Example — extending HoldingRow for KPIs:**
```typescript
// In depots/[id]/page.tsx (Server Component)
const [quotes, fundamentalsArr] = await Promise.all([
  Promise.all(tickers.map((t) => getCachedQuote(t))),
  Promise.all(tickers.map((t) => getCachedFundamentals(t))),
]);
const fundamentalsMap = new Map(tickers.map((t, i) => [t, fundamentalsArr[i]]));

const holdingsDisplay = Array.from(holdingsMap.values()).map((h) => {
  const f = fundamentalsMap.get(h.ticker);
  return {
    // ...existing fields...
    peRatio: f?.peRatio?.toFixed(2) ?? null,   // string | null — N/A on null
    pbRatio: f?.pbRatio?.toFixed(2) ?? null,
    dividendYield: f?.dividendYield?.toFixed(4) ?? null,
    debtEquity: f?.debtEquity?.toFixed(2) ?? null,
    evEbitda: f?.evEbitda?.toFixed(2) ?? null,
  };
});
```

### Pattern 2: Pure Functions for All Financial Computation

**What:** All computation (WACB, cash balance, DCF) lives in `lib/` as pure functions with zero I/O. Pages load data first, then call pure functions.

**When to use:** Any derived value. Never embed computation in Prisma queries, route handlers, or React components.

**Trade-offs:** Slightly more wiring in pages. Benefit: fully testable without mocking (proven by `lib/__tests__/holdings.test.ts`).

**Example for DCF:**
```typescript
// lib/dcf.ts — no imports from Prisma or Yahoo
export interface DcfParams {
  fcfPerShare: number;
  growthRate1: number;   // years 1–5
  growthRate2: number;   // years 6–10
  discountRate: number;
  projectionYears: number;
  terminalRate: number;
}

export interface DcfResult {
  intrinsicValue: number;
  marginOfSafety30: number;   // intrinsicValue * 0.70
  marginOfSafety50: number;   // intrinsicValue * 0.50
}

export function computeDcf(params: DcfParams): DcfResult { ... }
```

### Pattern 3: Nightly Job as Single Write Path for Background Data

**What:** All periodically-refreshed data (prices, fundamentals, dividends, snapshots) is written by the single `refresh-stock-cache.ts` Croner job. The job already runs at 02:00 with overlap protection (`protect: true`) and rate limiting (1500ms between tickers).

**When to use:** Every new piece of background-refreshed data is an extension of this job, not a new separate cron.

**Trade-offs:** One job doing multiple things. Acceptable at this scale. If job runtime grows beyond 10–15 minutes, split into separate Cron instances in the same file.

**Extension order in the job:**
```
1. [existing] Refresh prices for all tickers (loop with 1500ms delay)
2. [new] For each ticker in loop: fetch + write dividends
3. [new] After ticker loop: write depot snapshots (prices are now fresh)
```

### Pattern 4: Route Handlers Only for Mutations, Never Reads

**What:** No route handler exists for reading data. All reads happen in RSC pages via Prisma or the service layer. Route handlers only handle POST, PATCH, DELETE.

**When to use:** All new v1.1 routes follow this. DCF save → route handler. Watchlist add/tag → route handlers. Watchlist list view → RSC page reads Prisma directly.

**Post-mutation refresh pattern:**
```typescript
// In client component after mutation success:
import { useRouter } from 'next/navigation';
const router = useRouter();
// After await fetch('/api/watchlist', { method: 'POST', ... })
router.refresh(); // triggers RSC re-fetch without full page navigation
```

---

## Data Flow Summary

### Full v1.1 Data Flow Map

```
Yahoo Finance / Finnhub
        │
        ▼ nightly 02:00 (Croner)
┌───────────────────────────────────┐
│  refresh-stock-cache.ts (job)     │
│  per ticker:                      │
│    getCachedQuote()               │  → PriceCache (date series)
│    getCachedFundamentals()        │  → FundamentalsCache (1 per ticker)
│    [new] getDividends()           │  → Dividend (announced)
│  per depot (after ticker loop):   │
│    [new] writeDepotSnapshot()     │  → DepotSnapshot (1 per depot per day)
└───────────────────────────────────┘

User interactions:
┌───────────────────────────────────────────────────────────┐
│  GET /depots/[id] (RSC page)                              │
│    computeHoldings() + computeCashBalance()               │
│    getCachedQuote() per ticker                            │
│    [new] getCachedFundamentals() per ticker               │
│    → HoldingsTable [new KPI columns]                      │
│    [new] prisma.depotSnapshot.findMany                    │
│    → [new] PerformanceChart                               │
└───────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────┐
│  GET /dcf/[ticker] (RSC page)                             │
│    getCachedFundamentals() + prisma.dcfOverride.findUnique│
│    → DcfCalculator (client: computeDcf() live)            │
│    Save → POST /api/dcf/[ticker]                          │
└───────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────┐
│  GET /dividends (RSC page)                                │
│    user's depots → computeHoldings() per depot            │
│    prisma.dividend.findMany (held tickers, future exDate) │
│    → DividendCalendar                                     │
└───────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────┐
│  GET /watchlist (RSC page)                                │
│    prisma.watchlistEntry + include tags                   │
│    PriceCache + FundamentalsCache per ticker              │
│    → WatchlistTable                                       │
│    Mutations → /api/watchlist/* → router.refresh()        │
└───────────────────────────────────────────────────────────┘
```

---

## Build Order (Dependency-Driven)

| # | Feature | Why This Position | Dependency |
|---|---------|-------------------|-----------|
| 1 | **KPIs in HoldingsTable** | Zero new infrastructure. `FundamentalsCache` already populated. 2-file change. Fastest win. Validates KPI data correctness before DCF depends on it. | None |
| 2 | **Watchlist (basic — no KPIs)** | Self-contained CRUD. Validates Tag + WatchlistEntry + WatchlistTag schema plumbing. Nightly job already handles ticker refresh. | None |
| 3 | **DCF Calculator** | Depends on KPI data quality (validated in #1). New pure function + page + route. Most complex UI of v1.1. Isolated from job changes. | #1 |
| 4 | **Performance Graph** | Requires snapshot writer (new) and nightly job extension. Chart has no data until first nightly run — build writer, verify data, then build chart. | None (but needs a nightly run to show data) |
| 5 | **Dividend Calendar** | Requires nightly job extension for dividend fetching. Shares job extension work with #4 — build in same phase as or after snapshot writer. | #4 (shared job extension) |
| 6 | **Watchlist KPIs** | Add KPI columns to WatchlistTable once KPI display pattern proven in #1. | #1, #2 |

---

## Anti-Patterns

### Anti-Pattern 1: Calling Yahoo Finance per page load for KPIs

**What people do:** Skip the cache layer and call `getCachedFundamentals()` with a very short TTL (or bypass it entirely) to get "fresh" KPIs on each depot page load.

**Why it's wrong:** Yahoo rate-limits aggressively. 10 holdings × N users = hundreds of calls per minute. 429s will appear within minutes of launch.

**Do this instead:** Trust the 7-day `FundamentalsCache` TTL already in place. Quarterly reports update fundamentals quarterly — a week-old cache is current for value investing.

### Anti-Pattern 2: DCF as a pure server-rendered form

**What people do:** Build DCF as a Next.js server action or RSC form that round-trips to the server on every parameter change.

**Why it's wrong:** DCF is inherently interactive. Users want to see intrinsic value update as they adjust the discount rate. Server round-trips per slider drag create unacceptable latency.

**Do this instead:** Load initial values server-side (RSC). Run `computeDcf()` client-side on every input change (instant). Send one server call only on explicit Save.

### Anti-Pattern 3: Backfilling performance history from PriceCache

**What people do:** Attempt to reconstruct historical portfolio values by joining the transaction log with PriceCache date entries going back to the first transaction.

**Why it's wrong:** `PriceCache` only has data from when the app started running (v1.0 launch). There is no historical price data for dates before that. Any backfilled graph points would be fabricated or missing.

**Do this instead:** Accept that the performance graph starts from v1.1 launch. Show a clear "History starts accumulating from today" empty state. The graph value compounds over time.

### Anti-Pattern 4: Per-ticker dividend fetching on the dividend calendar page render

**What people do:** Fetch upcoming dividends from Yahoo Finance in the RSC page, one API call per held ticker.

**Why it's wrong:** Same rate-limit problem as anti-pattern 1, with the additional issue that the dividend calendar page could trigger 20+ Yahoo calls for a well-diversified depot.

**Do this instead:** Fetch and write dividends in the nightly job. The dividend calendar page reads from the `Dividend` table exclusively.

### Anti-Pattern 5: Watchlist associated with a depot

**What people do:** Add `depotId` to `WatchlistEntry` to let users have "per-depot watchlists."

**Why it's wrong:** `PROJECT.md` explicitly states "one watchlist per user, independent of depots." The schema enforces `userId` FK on `WatchlistEntry`. A stock on a watchlist is being researched — it may not be in any depot yet.

**Do this instead:** Keep `WatchlistEntry` scoped to `userId`. The existing schema is correct.

### Anti-Pattern 6: Storing P&L or current holdings as mutable columns

**What people do:** Add a `currentQuantity` or `unrealizedPnl` column to `Depot` or create a separate `holdings` table that is updated on every transaction write.

**Why it's wrong:** Immediately creates consistency risk between the mutable cache and the transaction log. Makes historical replay impossible. `computeHoldings()` on a typical depot (50–200 transactions) takes < 1ms — there is no performance justification.

**Do this instead:** Always derive holdings by replaying `computeHoldings()` from the transaction log. The existing approach is correct and proven.

---

## Integration Points Summary

### Modified files (confirmed from codebase inspection)

| File | Type of Change | Estimated Scope |
|------|---------------|-----------------|
| `app/(app)/depots/[id]/page.tsx` | Add parallel fundamentals fetches; extend serialization; add PerformanceChart | Medium |
| `components/holdings-table.tsx` | Extend `HoldingRow`; add KPI columns | Small |
| `lib/stock/provider.ts` | Add `getDividends()` to `StockProvider` interface | Small |
| `lib/stock/yahoo-provider.ts` | Implement `getDividends()` | Medium |
| `lib/stock/cache.ts` | Add `writeDividends()` write helper | Small |
| `jobs/refresh-stock-cache.ts` | Add snapshot writing loop + dividend fetching after price loop | Medium |

### New files

| File | Purpose |
|------|---------|
| `lib/dcf.ts` | Pure `computeDcf()` function — zero I/O |
| `lib/snapshots.ts` | `writeDepotSnapshot()` — writes to DepotSnapshot |
| `app/(app)/dcf/[ticker]/page.tsx` | DCF calculator RSC wrapper |
| `app/(app)/dividends/page.tsx` | Dividend calendar RSC page |
| `app/(app)/watchlist/page.tsx` | Watchlist RSC page |
| `app/api/dcf/[ticker]/route.ts` | DCF override GET + POST |
| `app/api/watchlist/route.ts` | Watchlist entry POST |
| `app/api/watchlist/[ticker]/route.ts` | Watchlist entry DELETE + PATCH |
| `app/api/watchlist/[ticker]/tags/route.ts` | Tag POST |
| `app/api/watchlist/[ticker]/tags/[tagId]/route.ts` | Tag DELETE |
| `components/performance-chart.tsx` | Two-line Recharts chart |
| `components/dcf-calculator.tsx` | Interactive DCF form with live compute |
| `components/dividend-calendar.tsx` | Monthly-grouped dividend list |
| `components/watchlist-table.tsx` | Watchlist table with client-side tag filter |
| `components/add-to-watchlist-dialog.tsx` | Add stock to watchlist (reuses TickerSearchInput) |

---

## Sources

- Codebase direct inspection (all HIGH confidence):
  - `prisma/schema.prisma`
  - `src/lib/holdings.ts`
  - `src/lib/stock/service.ts`, `cache.ts`, `provider.ts`
  - `src/app/(app)/depots/[id]/page.tsx`
  - `src/components/holdings-table.tsx`
  - `src/jobs/refresh-stock-cache.ts`
  - `src/instrumentation.ts`
- `.planning/PROJECT.md` — feature requirements and key decisions

---

*Architecture research for: Depot Manager v1.1 Analytics — integration into existing Next.js 16 / Prisma / SQLite stack*
*Researched: 2026-02-25*
