# Architecture Research

**Domain:** Depot Manager v2.1 Analytics & Polish — integration layer for existing Next.js 16 / Prisma / SQLite stack
**Researched:** 2026-02-28
**Confidence:** HIGH — based entirely on direct codebase inspection

---

## Existing Architecture Baseline

v2.1 adds to the established v2.0 architecture. All existing patterns must be preserved.

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Next.js App Router                           │
├──────────────────────┬──────────────────────┬───────────────────────┤
│   RSC Pages (SSR)    │   Client Components   │   API Routes (fetch)  │
│  /dashboard          │  DepotPageClient      │  GET /api/stocks/     │
│  /depots/[id]        │  DepotPerformance     │    [ticker]           │
│  /dcf/[ticker]       │  DcfCalculator        │  GET /api/depots/[id] │
│  /stocks/[ticker]**  │  StockAnalysisClient**│    /performance       │
│                      │                       │  GET /api/stocks/     │
│                      │                       │    [ticker]/history** │
├──────────────────────┴──────────────────────┴───────────────────────┤
│                         Service Layer (src/lib/)                      │
│  holdings.ts              performance.ts          format-kpi.ts       │
│  computeHoldings()        computePerformanceTimeline()  formatKpi()  │
│  computeCashBalance()     ChartPoint{date,          [MODIFY]         │
│  computeDividendReturn()** investedCapital,                           │
│  computeTotalReturn()**   marketValue,cashBalance**}                  │
│                                                   format-number.ts** │
│  stock/fx.ts**            stock/service.ts        formatNumber()**   │
│  getFxRate()**            getCachedQuoteSWR()                        │
├─────────────────────────────────────────────────────────────────────┤
│                         Data Layer (Prisma + SQLite)                  │
│  Transaction  PriceCache  FundamentalsCache  Dividend  DepotSnapshot │
│  FxRateCache** (fromCurrency+toCurrency+date composite PK)           │
│                                                                       │
│  Providers: Yahoo Finance v3 (primary) → Finnhub (fallback)          │
│  FX: Yahoo Finance 'EURUSD=X' pair quotes                            │
└─────────────────────────────────────────────────────────────────────┘
```

** = new in v2.1

### Existing Constraints (Must Not Break)

1. **RSC boundary serialization:** `Prisma.Decimal` and `BigInt` cannot cross the RSC→Client boundary. All server components call `.toFixed(n)` or `.toString()` before passing as props. TypeScript does not catch violations — enforced by convention.

2. **SWR-style price fetching:** Pages use `getCachedQuoteSWR`, never `getCachedQuote`. Never block RSC render on live provider calls.

3. **Batch DB reads:** No per-ticker queries in loops. Always `findMany({ where: { ticker: { in: tickers } } })` then build a Map.

4. **canWrite / canRead auth pattern:** All mutation API routes check auth using the established depot-ownership OR write-share pattern.

5. **Transaction model invariant:** `fxRate` field already exists on `Transaction` (default 1). `currency` field already exists. Both were added in v1.x and are available for FX conversion without migration.

---

## New Feature Integration Analysis

### Feature 1: Total Return (Dividends in ROI)

**What changes:** The existing "Total Return" KPI on holdings and portfolio cards shows simple unrealized P&L (market value vs cost). v2.1 adds received dividends to the numerator.

**Current state:**
- `computeHoldings()` in `src/lib/holdings.ts` ignores DIVIDEND transactions (documented behavior)
- `computeCashBalance()` correctly adds DIVIDEND `price` field to cash
- KPI display shows `(marketValue - totalCost) / totalCost * 100` — no dividend component

**Integration approach:** Add two pure functions to `src/lib/holdings.ts`. No I/O. The transactions array is already in scope at the depot page RSC.

**New functions in `src/lib/holdings.ts`:**
```typescript
export interface ReturnMetrics {
  totalDividendsReceived: Prisma.Decimal;
  totalReturn: Prisma.Decimal;      // (marketValue + dividends - cost)
  totalReturnPct: Prisma.Decimal;   // as percentage
}

// Sum all DIVIDEND transaction price fields (the received amount)
export function computeDividendReturn(transactions: TxnInput[]): Prisma.Decimal {
  let total = new Prisma.Decimal(0);
  for (const tx of transactions) {
    if (tx.type === 'DIVIDEND') total = total.plus(tx.price);
  }
  return total;
}

// Simple total return: (marketValue + dividendsReceived - totalCost) / totalCost
export function computeTotalReturn(
  totalCost: Prisma.Decimal,
  currentMarketValue: Prisma.Decimal,
  dividendsReceived: Prisma.Decimal,
): ReturnMetrics {
  const gain = currentMarketValue.plus(dividendsReceived).minus(totalCost);
  const pct = totalCost.isZero()
    ? new Prisma.Decimal(0)
    : gain.dividedBy(totalCost).times(100);
  return { totalDividendsReceived: dividendsReceived, totalReturn: gain, totalReturnPct: pct };
}
```

**Data flow:**
```
depots/[id]/page.tsx (RSC)
  → transactions already fetched (all 5 types)
  → computeHoldings(transactions) → holdingsMap (existing)
  → computeDividendReturn(transactions) → dividendsReceived  [NEW]
  → for each holding:
      computeTotalReturn(h.totalCost, marketValue, dividendsReceived)  [NEW]
  → extend holdingsDisplay[] with: dividendReturnPct, totalReturnPct
  → DepotKpiCards → add Total Return (with dividends) row  [MODIFY]
  → HoldingsTable → add total return column (optional per-holding)  [MODIFY]
```

**Modified files:**
- `src/lib/holdings.ts` — add `computeDividendReturn`, `computeTotalReturn`, `ReturnMetrics`
- `src/app/(app)/depots/[id]/page.tsx` — compute and serialize new return metrics
- `src/components/depot-kpi-cards.tsx` — add Total Return (dividends included) KPI card
- `src/components/portfolio-kpi-cards.tsx` — add Total Return (dividends included) to dashboard summary

**No schema changes. No new API routes.**

---

### Feature 2: Multicurrency FX Conversion

**What changes:** Multi-currency depots currently show separate currency-group totals (EUR total, USD total). v2.1 converts everything to depot base currency so one unified total is shown.

**Current state:**
- `Transaction` has `fxRate Decimal @default(1)` and `currency String` — existing fields, defaulted to 1 (identity)
- `computePerformanceTimeline` already multiplies by `txn.fxRate` in the replay loop (code at line 165)
- Dashboard aggregates by `depot.currency` key — separate groups, no FX
- Users currently enter FX rates manually (or leave at 1 for same-currency transactions)

**Integration approach — two-part:**

**Part A — Auto-populate `fxRate` on transaction POST:** When a new transaction is submitted and `tx.currency !== depot.currency`, look up the current FX rate and store it on the transaction record. This preserves the rate at transaction time (important for historical accuracy). Existing transactions with `fxRate = 1` are correct for same-currency transactions and approximately correct for cross-currency ones entered before this feature.

**Part B — FX display in holdings and dashboard:** Use the stored `fxRate` on each transaction to compute a base-currency equivalent for aggregation. For current holdings market value, fetch today's FX rate.

**New module: `src/lib/stock/fx.ts`:**
```typescript
import YahooFinance from 'yahoo-finance2';
import { prisma } from '@/lib/prisma';

const yf = new YahooFinance();

export async function getFxRate(
  from: string,
  to: string,
): Promise<number | null> {
  if (from === to) return 1;

  // Check FxRateCache — fresh if fetched today
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const cached = await prisma.fxRateCache.findFirst({
    where: { fromCurrency: from, toCurrency: to, date: { gte: today } },
  });
  if (cached) return cached.rate.toNumber();

  // Fetch from Yahoo Finance currency pair (e.g., 'EURUSD=X')
  const pair = `${from}${to}=X`;
  try {
    const quote = await yf.quote(pair);
    const rate = (quote as { regularMarketPrice?: number }).regularMarketPrice ?? null;
    if (rate != null) {
      await prisma.stock.upsert({ where: { ticker: pair }, create: { ticker: pair }, update: {} });
      await prisma.fxRateCache.upsert({
        where: { fromCurrency_toCurrency_date: { fromCurrency: from, toCurrency: to, date: today } },
        create: { fromCurrency: from, toCurrency: to, date: today, rate },
        update: { rate },
      });
    }
    return rate;
  } catch {
    return null;
  }
}
```

**New Prisma model (`prisma/schema.prisma`):**
```prisma
model FxRateCache {
  fromCurrency String
  toCurrency   String
  date         DateTime
  rate         Decimal

  @@id([fromCurrency, toCurrency, date])
  @@index([fromCurrency, toCurrency, date])
}
```

**Modified files:**
- `prisma/schema.prisma` — add `FxRateCache` model (requires `prisma migrate dev`)
- `src/lib/stock/fx.ts` — new module
- `src/app/api/depots/[id]/transactions/route.ts` — on POST, call `getFxRate(tx.currency, depot.currency)` if currencies differ; store result as `fxRate`
- `src/app/(app)/dashboard/page.tsx` — fetch today's FX rate for each cross-currency depot; convert market values to user's primary currency for unified total
- `src/app/(app)/depots/[id]/page.tsx` — use stored `fxRate` on each transaction when summing total cost in base currency; use current FX rate for current market value in base currency

**Important:** FX rate fetch may fail (Yahoo Finance down, unknown pair). Always default to `fxRate = 1` if null. Never block transaction save on FX failure.

---

### Feature 3: Performance Graph Improvements

**What changes:**
1. Y-axis currently uses a fixed domain causing flat graphs when invested capital and market value are close in magnitude. Replace with dynamic domain.
2. The "cash" area below invested capital is missing. Add a gray area representing idle cash balance.
3. Market value line should represent equity only (stock value), not include cash. Currently `marketValue` in ChartPoint does not include cash — this is already correct. The graph just needs a cash band shown visually.

**Current `ChartPoint` interface:**
```typescript
export interface ChartPoint {
  date: string;
  investedCapital: number;
  marketValue: number;
}
```

**Modified `ChartPoint` (backward-compatible):**
```typescript
export interface ChartPoint {
  date: string;
  investedCapital: number;
  marketValue: number;
  cashBalance?: number;  // NEW — optional, undefined if not computed
}
```

**Changes to `computePerformanceTimeline`:**
Add a running cash balance tracker alongside the existing `investedCapital` tracker. Cash follows all 5 transaction types (BUY subtracts, SELL adds, CASH_IN adds, CASH_OUT subtracts, DIVIDEND adds). Emit `cashBalance` on each ChartPoint.

**Changes to `DepotPerformanceChart`:**
```
Before:
  Area (investedCapital) — blue gradient
  Area (marketValue gap) — green/red gap between market and invested
  Line (marketValue) — bold chart-1 color

After:
  Area (cashBalance) — gray, rendered lowest (shows idle cash band)
  Area (investedCapital) — blue gradient (cost basis of stocks)
  Area (marketValue gap) — green/red gap between market and invested
  Line (marketValue) — bold chart-1 color (stock equity only)

Y-axis domain: [
  Math.min(...data.flatMap(p => [p.cashBalance ?? 0, p.investedCapital, p.marketValue])) * 0.95,
  Math.max(...data.flatMap(p => [p.investedCapital, p.marketValue])) * 1.05
]
```

**Modified files:**
- `src/lib/performance.ts` — add `cashBalance` to `ChartPoint`; track running cash balance in replay loop
- `src/components/depot-performance-chart.tsx` — add cash area; dynamic Y-axis domain; update CustomTooltip

**The API route response gains the `cashBalance` field automatically** — it serializes `ChartPoint[]` as JSON. No route change needed.

---

### Feature 4: Thousand Separator for All Numbers

**What changes:** Numbers throughout the app show without thousand separators (`12345.67` instead of `12,345.67` or `12.345,67` in de-DE locale). The de-DE locale is already used inconsistently in `depot-performance-chart.tsx` CustomTooltip and `portfolio-kpi-cards.tsx`.

**Integration approach:** New central `formatNumber()` utility. Mechanically applied to all financial displays. Replaces inline `toLocaleString` calls and extends `formatKpi`.

**New module: `src/lib/format-number.ts`:**
```typescript
export interface FormatNumberOptions {
  decimals?: number;             // default 2
  style?: 'decimal' | 'currency' | 'percent';
  currency?: string;             // required if style = 'currency'
  compact?: boolean;             // K/M shorthand (for axis labels only)
}

export function formatNumber(
  value: number | string | null | undefined,
  options: FormatNumberOptions = {},
): string {
  if (value == null) return 'N/A';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (!isFinite(num)) return 'N/A';

  const { decimals = 2, style = 'decimal', currency, compact = false } = options;

  if (compact) {
    if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (Math.abs(num) >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  }

  return new Intl.NumberFormat('de-DE', {
    style,
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}
```

**Modification to `formatKpi`:** Update to delegate to `formatNumber` for its final string output, preserving the existing N/A-for-null contract.

**Scope of number display changes (mechanical sweep):**
- `src/components/holdings-table.tsx` — all price/cost/P&L cells
- `src/components/watchlist-table.tsx` — price cells
- `src/components/transaction-history.tsx` — price/qty cells
- `src/components/depot-performance-chart.tsx` — CustomTooltip (replace `toLocaleString`)
- `src/components/portfolio-kpi-cards.tsx` — `formatCurrency` function (replace with `formatNumber`)
- `src/components/depot-kpi-cards.tsx` — all KPI values
- `src/components/dividend-calendar-table.tsx` — amount cells
- `src/components/depot-card.tsx` — market value display
- Any new components created in v2.1

**Modified files:**
- `src/lib/format-number.ts` — new module
- `src/lib/format-kpi.ts` — delegate to `formatNumber`
- All financial display components (see scope above)

**No schema changes. No API changes.**

---

### Feature 5: Stock Analysis Page

**What changes:** A new `/stocks/[ticker]` page providing a per-ticker hub: 1-year price chart, fundamentals summary (KPI cards), and a link to the DCF calculator.

**Current state:** The DCF landing page at `/dcf` already has a ticker search and routes to `/dcf/[ticker]`. Holdings rows and watchlist rows link to `/dcf/[ticker]` per v2.0. The stock analysis page is a richer companion — ticker overview with price history — sitting at `/stocks/[ticker]`.

**New RSC page: `src/app/(app)/stocks/[ticker]/page.tsx`:**
```
depots/[id] and watchlist rows → link to /stocks/[ticker]
/stocks/[ticker] RSC page:
  → auth check (redirect to /login if not authenticated)
  → prisma.priceCache.findMany (1yr history for chart)
  → prisma.fundamentalsCache.findUnique (KPIs)
  → prisma.dcfOverride.findUnique (user's saved override, for DCF link)
  → if priceCache coverage < 50%: yf.historical() backfill (same pattern as performance.ts)
  → serialize all Decimal/Date to primitives
  → return <StockAnalysisClient> with pre-loaded data
```

**New client component: `src/components/stock-analysis-client.tsx`:**
```
StockAnalysisClient receives:
  ticker: string
  history: { date: string; close: number | null }[]
  fundamentals: { peRatio, pbRatio, dividendYield, debtEquity, evEbitda, ... } | null
  currentPrice: number | null
  currency: string | null

Renders:
  - Ticker header with current price and currency
  - Recharts AreaChart for 1yr price history (same library as existing charts)
    - time preset buttons: 1M / 3M / 6M / 1Y (client-side filter on history array)
  - Fundamentals KPI cards (reuse existing KPI display pattern from HoldingsTable)
  - "Open DCF Calculator" button → /dcf/[ticker]
```

**New API route: `src/app/api/stocks/[ticker]/history/route.ts`:**
```
GET /api/stocks/[ticker]/history?from=YYYY-MM-DD&to=YYYY-MM-DD
  → auth check
  → read PriceCache for ticker in date range
  → if coverage < 50%: backfill from Yahoo Finance historical (same pattern)
  → return { history: { date, close }[] }
```

This API route is optional at initial implementation. The RSC page can read PriceCache directly (same as `depots/[id]` reads sparklines from PriceCache). An API route is only needed if `StockAnalysisClient` wants to re-fetch when the user changes time presets. For v2.1, use client-side filtering of the pre-loaded 1yr data; skip the API route entirely.

**Ticker linking:** Update holdings-table and watchlist-table row click/link targets to include `/stocks/[ticker]` option (or make the ticker chip a link to `/stocks/[ticker]`).

**New files:**
- `src/app/(app)/stocks/[ticker]/page.tsx`
- `src/components/stock-analysis-client.tsx`

**Modified files:**
- `src/components/holdings-table.tsx` — ticker cell links to `/stocks/[ticker]`
- `src/components/watchlist-table.tsx` — ticker cell links to `/stocks/[ticker]`

**No schema changes. No new API routes (client-side filtering handles time presets).**

---

### Feature 6: Bulk Entry Dialog UX

**What changes:** The bulk entry dialog is too narrow on desktop. Bulk entry buttons are confusing on mobile (no space for a spreadsheet layout).

**Integration approach:** Pure UI changes to `bulk-transaction-form.tsx` and the dialog wrapper that renders it.

**Changes:**
- Dialog `max-w` class: change from current value to `sm:max-w-4xl` for desktop width
- Bulk entry trigger buttons: wrap in `hidden sm:flex` (or `sm:block`) to hide on mobile
- Alternatively, move bulk entry to a separate route (`/depots/[id]/bulk-entry`) with a dedicated page for mobile-friendliness — but this is more invasive. Dialog approach is lower risk.

**Modified files:**
- `src/components/bulk-transaction-form.tsx` — or the dialog wrapper in `depot-page-client.tsx` — widen dialog, conditionally hide trigger on mobile

**No schema changes. No API changes.**

---

### Feature 7: Depot Visibility Polish

**What changes:** Shared and public depots should visually distinguish from owned depots.

**Integration approach:** Pure CSS/class changes to `DepotCard` and possibly the depot page header. A subtle background color difference (e.g., `bg-muted/30` for public, `bg-blue-950/20` for shared) plus a badge already exists (`Public`/`Private`).

**Modified files:**
- `src/components/depot-card.tsx` — apply conditional background class based on `isOwner` and `isPublic` props (both already passed)
- Optionally `src/app/(app)/depots/[id]/page.tsx` — apply different page-level background wrapper class

**No schema changes. No API changes.**

---

### Feature 8: Dead Code Deletion

**What to delete:**
- `src/components/watchlist-actions.tsx` — verified as dead code per PROJECT.md

**No other changes.**

---

## Component Boundaries Summary: New vs Modified

### New Files

| File | Type | Purpose |
|------|------|---------|
| `src/lib/format-number.ts` | Utility | `formatNumber()` with thousand separators — central formatter |
| `src/lib/stock/fx.ts` | Service | `getFxRate()` — Yahoo Finance currency pair fetch, FxRateCache read/write |
| `src/app/(app)/stocks/[ticker]/page.tsx` | RSC page | Stock analysis hub: price chart, fundamentals, DCF link |
| `src/components/stock-analysis-client.tsx` | Client component | 1yr Recharts price chart, time presets, fundamentals KPI cards |

### Modified Files

| File | Change Summary |
|------|----------------|
| `src/lib/holdings.ts` | Add `computeDividendReturn()`, `computeTotalReturn()`, `ReturnMetrics` interface |
| `src/lib/performance.ts` | Add `cashBalance?` to `ChartPoint`; track running cash in replay loop |
| `src/lib/format-kpi.ts` | Delegate to `formatNumber()` for consistent thousand separator |
| `prisma/schema.prisma` | Add `FxRateCache` model |
| `src/app/(app)/depots/[id]/page.tsx` | Compute `dividendsReceived`, `totalReturn`; serialize new fields |
| `src/app/(app)/dashboard/page.tsx` | FX-convert cross-currency depot values for unified totals |
| `src/app/api/depots/[id]/transactions/route.ts` | Auto-populate `fxRate` via `getFxRate()` on POST |
| `src/components/depot-performance-chart.tsx` | Add cash area; dynamic Y-axis domain; update CustomTooltip |
| `src/components/depot-kpi-cards.tsx` | Add Total Return (dividends included) KPI card |
| `src/components/portfolio-kpi-cards.tsx` | Add Total Return (dividends included) KPI card |
| `src/components/holdings-table.tsx` | Ticker links to `/stocks/[ticker]`; apply `formatNumber()` |
| `src/components/watchlist-table.tsx` | Ticker links to `/stocks/[ticker]`; apply `formatNumber()` |
| `src/components/transaction-history.tsx` | Apply `formatNumber()` |
| `src/components/depot-performance-chart.tsx` | Replace inline `toLocaleString` with `formatNumber()` |
| `src/components/portfolio-kpi-cards.tsx` | Replace inline `formatCurrency` with `formatNumber()` |
| `src/components/dividend-calendar-table.tsx` | Apply `formatNumber()` |
| `src/components/depot-card.tsx` | Apply `formatNumber()`; conditional background for shared/public |
| `src/components/bulk-transaction-form.tsx` | Wider dialog on desktop; hide bulk buttons on mobile |

### Deleted Files

| File | Reason |
|------|--------|
| `src/components/watchlist-actions.tsx` | Dead code — no current consumers |

---

## Data Flow Patterns

### Pattern 1: Total Return with Dividends

```
RSC DepotPage
    |
transactions[] (already fetched — all 5 types)
    |
    +---> computeHoldings(transactions)  → holdingsMap  [existing]
    +---> computeDividendReturn(transactions)  → dividendsReceived  [NEW]
    |
    for each holding in holdingsMap:
      currentMarketValue = qty × currentPrice  [existing]
      totalCost = h.totalCost  [existing]
      computeTotalReturn(totalCost, currentMarketValue, dividendsReceived)  [NEW]
          |
          → totalReturnPct (serialized to string → client)
          → totalReturn (serialized to string → client)
    |
    holdingsDisplay[].totalReturnPct → HoldingsTable  [MODIFY]
    depotKpiCards.totalReturn        → DepotKpiCards  [MODIFY]
```

### Pattern 2: FX Rate Flow

```
POST /api/depots/[id]/transactions
    |
    if tx.currency !== depot.currency:
      getFxRate(tx.currency, depot.currency)  [NEW, may return null]
          |
          FxRateCache check → if fresh: return cached
          Yahoo Finance 'EURUSD=X' quote → store in FxRateCache
    |
    prisma.transaction.create({ ..., fxRate: fxRate ?? 1 })
    |
    [stored on transaction — preserved for historical replay]

computePerformanceTimeline() already uses txn.fxRate → no change needed
```

### Pattern 3: Stock Analysis Page

```
User navigates to /stocks/[ticker]
    |
RSC StockAnalysisPage
    |
    Parallel Prisma queries:
      priceCache.findMany (1yr, orderBy date asc) → history[]
      fundamentalsCache.findUnique              → fundamentals
      (optional) dcfOverride.findUnique         → has saved DCF?
    |
    if history coverage < 50%:
      yf.historical() backfill (same pattern as performance.ts lines 94-137)
    |
    Serialize: date.toISOString().slice(0,10), close.toNumber()
    |
    <StockAnalysisClient
      ticker={upper}
      history={serializedHistory}
      fundamentals={serializedFundamentals}
      currentPrice={number | null}
      currency={string | null}
    />
    |
    StockAnalysisClient (client):
      useState: selectedRange = '1Y'  // '1M' | '3M' | '6M' | '1Y'
      filteredHistory = history.filter(p => p.date >= rangeStart)
      Recharts AreaChart on filteredHistory (no API call for range change)
      Fundamentals KPI card grid
      "DCF Calculator" button → /dcf/[ticker]
```

### Pattern 4: Performance Graph Cash Area

```
computePerformanceTimeline() — modify replay loop:

Before (existing):
  runningHoldings: Map<ticker, qty>
  investedCapital: Decimal

After (modified):
  runningHoldings: Map<ticker, qty>
  investedCapital: Decimal
  cashBalance: Decimal   [NEW]

  BUY:      cashBalance -= (qty × price + fees)
  SELL:     cashBalance += (qty × price - fees)
  CASH_IN:  cashBalance += price
  CASH_OUT: cashBalance -= price
  DIVIDEND: cashBalance += price

ChartPoint emits: { date, investedCapital, marketValue, cashBalance }

DepotPerformanceChart:
  Adds <Area dataKey="cashBalance"> with gray fill, rendered before investedCapital
  Y-axis domain: [min(cashBalance, investedCapital, marketValue) * 0.95,
                  max(investedCapital, marketValue) * 1.05]
```

---

## Build Order (Dependency Graph)

Priority: foundational utilities before features that depend on them.

```
Tier 1 — No dependencies (build first):
  1. formatNumber() utility     — zero deps; all other number display depends on this
  2. Apply thousand separators  — mechanical sweep using formatNumber(); test visually
  3. Dead code deletion         — watchlist-actions.tsx; zero risk

Tier 2 — Pure logic, no schema change:
  4. computeDividendReturn() + computeTotalReturn()   — pure functions, no DB
  5. Total return in depot KPI cards and holdings    — consumes step 4

Tier 3 — Performance graph (no schema change, isolated):
  6. ChartPoint cashBalance field in performance.ts  — add optional field
  7. DepotPerformanceChart cash area + Y-axis fix    — consumes step 6

Tier 4 — Schema change (requires migration):
  8. FxRateCache Prisma model + migration            — DB change, do in isolation
  9. getFxRate() in stock/fx.ts                      — depends on step 8
  10. Auto-populate fxRate on transaction POST       — depends on step 9
  11. FX conversion in dashboard + depot aggregation — depends on steps 9-10

Tier 5 — New pages (no schema change):
  12. StockAnalysisPage RSC + StockAnalysisClient    — independent of FX; needs formatNumber (step 1)
  13. Update ticker links in holdings + watchlist    — depends on step 12 existing

Tier 6 — Pure UI polish (no logic, no schema):
  14. Bulk entry dialog wider + mobile hiding        — no deps
  15. Depot shared/public visual distinction         — no deps
```

**Critical path:** Steps 1-3 unlock parallel work. The schema migration at step 8 is the highest-risk step (SQLite migration in production — needs documented rollback).

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: FX Rate Fetch Inside Performance Replay Loop

**What people do:** Call `getFxRate()` for each transaction inside the `computePerformanceTimeline()` day-by-day loop, making async calls inside an already-slow computation.

**Why it's wrong:** The replay loop runs O(days × tickers). Async FX calls inside it compound latency and cause N DB roundtrips. The function is already slow on first run (historical Yahoo backfill).

**Do this instead:** Pre-fetch all needed FX rates as a batch before the replay loop. Build an `fxMap: Map<'FROM→TO', number>` then use it inline. The `fxRate` is already stored on each `Transaction` — use `txn.fxRate` directly inside the loop (it was auto-populated at transaction entry time).

### Anti-Pattern 2: Re-Fetching Dividend Transactions Separately

**What people do:** Add a new Prisma query to fetch only DIVIDEND transactions for return calculation.

**Why it's wrong:** The depot RSC page already fetches ALL transactions (`prisma.transaction.findMany({ where: { depotId: id } })`). Dividend transactions are already in that array. A second query is an unnecessary DB roundtrip.

**Do this instead:** Pass the existing `transactions` array to `computeDividendReturn()`. Zero additional I/O.

### Anti-Pattern 3: Making ChartPoint.cashBalance Breaking

**What people do:** Change `ChartPoint` to require `cashBalance` (non-optional), breaking existing callers (dashboard uses `computePerformanceTimeline` for 30-day depot sparklines).

**Why it's wrong:** `dashboard/page.tsx` calls `computePerformanceTimeline()` and uses the result for `DepotCard` sparklines. These callers don't need `cashBalance` and their consumers (`MarketValueSparkline`) don't accept it.

**Do this instead:** `cashBalance?: number` — optional field. Existing callers work unchanged. `DepotPerformanceChart` checks `data.some(p => p.cashBalance != null)` before rendering the cash area.

### Anti-Pattern 4: Blocking Transaction Save on FX Fetch Failure

**What people do:** `await getFxRate()` in the transaction POST handler and return an error if it fails.

**Why it's wrong:** Yahoo Finance FX quotes can fail for unknown currency pairs or rate limits. Blocking the transaction save makes the app brittle for cross-currency users.

**Do this instead:** `const rate = await getFxRate(tx.currency, depot.currency) ?? 1`. Always default to 1. The FX rate is a best-effort enhancement, not a hard requirement. Stored FX rates can be corrected manually by re-submitting.

### Anti-Pattern 5: Adding Another Data Fetch to StockAnalysisClient for Time Range Changes

**What people do:** Wire the 1M/3M/6M/1Y time preset buttons in `StockAnalysisClient` to make API calls to a new `/api/stocks/[ticker]/history?from=...` route.

**Why it's wrong:** The RSC page already loads 1yr of `PriceCache` data. 1M, 3M, 6M are subsets of the 1Y data. No additional fetch is needed.

**Do this instead:** Client-side filter: `filteredHistory = history.filter(p => p.date >= rangeStart[selectedRange])`. Zero network roundtrips for range changes. If a user requests a range beyond 1yr, that is out of scope for v2.1.

---

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| Current (<50 users) | All patterns adequate. SQLite FxRateCache adds one table. |
| 50–500 users | FxRateCache prevents repeated Yahoo calls; rates cached per day. Performance timeline computation grows with depot count on dashboard — consider DepotSnapshot table (already in schema) for cached summaries. |
| 500+ users | SQLite write contention. Migrate to PostgreSQL via Prisma. |

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Yahoo Finance v3 (prices) | `YahooFinance` instance, `yf.historical()` | Existing pattern in `performance.ts` — reused for stock analysis page history |
| Yahoo Finance v3 (FX) | `yf.quote('EURUSD=X')` | New pattern in `fx.ts`. Currency pair ticker format: `${FROM}${TO}=X` |
| Yahoo Finance v3 (search) | `yf.search()` | Existing — no changes |
| Finnhub | `finnhub-provider.ts` | Fallback only — no changes |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| RSC page → Client component | Serialized plain objects (no Decimal/Date/BigInt) | Existing constraint — enforce on all new components |
| `holdings.ts` → depot page | Pure function call, no async | `computeDividendReturn` adds zero I/O |
| `performance.ts` → API route | Async, returns `ChartPoint[]` | Adding `cashBalance?` is backward-compatible |
| `fx.ts` → transactions POST | Async `getFxRate()`, may return null | Always `?? 1` fallback |
| Stock analysis page → DCF page | Navigation link (`/dcf/[ticker]`) | No shared state — pure URL navigation |
| `formatNumber()` → all displays | Direct import, synchronous | Single import replaces scattered `toLocaleString` calls |

---

## Sources

- Direct codebase inspection: `src/lib/holdings.ts` — `computeHoldings`, `computeCashBalance`, `TxnInput` interface
- Direct codebase inspection: `src/lib/performance.ts` — `computePerformanceTimeline`, `ChartPoint`, existing `fxRate` usage at line 165
- Direct codebase inspection: `src/lib/format-kpi.ts` — current formatter (no thousand separator)
- Direct codebase inspection: `src/lib/stock/service.ts` — `getCachedQuoteSWR`, `warmTickerCache` patterns
- Direct codebase inspection: `src/lib/stock/cache.ts` — `FxRateCache` design informed by existing `PriceCache` pattern
- Direct codebase inspection: `prisma/schema.prisma` — `Transaction.fxRate Decimal @default(1)` and `Transaction.currency String` exist already
- Direct codebase inspection: `src/app/(app)/depots/[id]/page.tsx` — RSC data orchestration pattern, RSC boundary serialization
- Direct codebase inspection: `src/app/(app)/dashboard/page.tsx` — currency-group aggregation, `computePerformanceTimeline` call pattern
- Direct codebase inspection: `src/app/(app)/dcf/[ticker]/page.tsx` — RSC pattern for ticker pages (template for stock analysis page)
- Direct codebase inspection: `src/components/depot-performance-chart.tsx` — existing chart structure for cash area addition
- Direct codebase inspection: `src/components/portfolio-kpi-cards.tsx` — `CurrencyGroupSummary` interface, existing `formatCurrency`
- Direct inspection: `src/app/api/depots/[id]/performance/route.ts` — confirms API route serializes `ChartPoint[]` directly

---

*Architecture research for: Depot Manager v2.1 Analytics & Polish*
*Researched: 2026-02-28*
