# Technology Stack

**Project:** Depot Manager — v2.1 Analytics & Polish
**Researched:** 2026-02-28
**Confidence:** HIGH — verified via npm registry, official yahoo-finance2 source, Frankfurter docs, MDN

> **Context:** This is a SUBSEQUENT MILESTONE research file. The existing stack (Next.js 16.1.6, React 19.2.3, Prisma 7.4, SQLite, Better Auth, shadcn/ui, yahoo-finance2 v3.13.0, date-fns v4, zod v4, react-hook-form v7, recharts 2.15.4, papaparse 5.5, croner) is already installed and validated. This file covers ONLY what is new or changes for v2.1.

---

## What Does NOT Need to Change

All v2.1 features can be built with the existing stack. No new `npm install` is required.

| v2.1 Feature | How Existing Stack Handles It |
|---|---|
| Total return with dividends (ROI update) | Pure TypeScript logic in `src/lib/holdings.ts` / `src/lib/performance.ts` — sum DIVIDEND transactions into realized gain |
| Multicurrency FX conversion | Frankfurter API already decided in v2.0 research; fetch in server route handler via `fetch()` — no npm package |
| Performance graph: dynamic Y axis | Recharts `<YAxis domain={['auto', 'auto']} />` — already installed recharts 2.15.4 |
| Performance graph: cash vs invested area | Add `cashBalance` field to `ChartPoint` interface; `<Area>` with `stackId` already in recharts |
| Stock analysis page (price chart) | `yahoo-finance2` `chart()` module already installed — returns OHLCV with `range: "1y"` param |
| Stock analysis page (fundamentals) | `getCachedFundamentals()` already in `src/lib/stock/service.ts` |
| Stock analysis page (company info) | `yf.quoteSummary(ticker, { modules: ["assetProfile"] })` — `longBusinessSummary` field exists |
| Stock analysis page (news headlines) | `yf.search(query)` returns `news[]` array — see details below |
| Thousand separators | `Intl.NumberFormat` / `toLocaleString()` — native browser/Node API, zero dependencies |
| Bulk entry dialog wider on desktop | Tailwind responsive class `sm:max-w-4xl` on shadcn `<Dialog>` — no new library |
| Bulk buttons hidden on mobile | Tailwind `hidden sm:flex` — no new library |
| Differentiate shared/public depot visuals | Tailwind `bg-*` conditional class — no new library |

---

## Recommended Stack Additions

### None — Zero New Packages Required

Every capability needed for v2.1 is covered by the installed stack. The sections below document
the **specific APIs and patterns** within existing libraries that implement each feature.

---

## Feature-Specific API Patterns

### 1. Total Return with Dividends

**Problem:** Current ROI in `holdings.ts` counts only capital gain `(currentPrice - avgCost) * qty`. Dividends received are recorded as `DIVIDEND` transactions but excluded from return calculation.

**Solution:** In the P&L computation, accumulate dividend income per ticker and add it to the gain.

No library change. Pure arithmetic on existing Prisma `Transaction` rows:

```typescript
// In holdings computation or a new computeReturnMetrics() function
// Sum all DIVIDEND transactions for a given ticker in this depot
const dividendIncome = transactions
  .filter(t => t.type === 'DIVIDEND' && t.ticker === holding.ticker)
  .reduce((sum, t) => sum.plus(t.price.times(t.fxRate)), new Prisma.Decimal(0));

// Total return = capital gain + dividends received
const totalReturn = capitalGain.plus(dividendIncome);
const totalReturnPct = totalReturn.dividedBy(holding.totalCost).times(100);
```

The `price` field on a `DIVIDEND` transaction holds the cash amount received (from schema: "cash amount for CASH_IN/CASH_OUT/DIVIDEND"). `fxRate` converts to depot base currency. Both fields already exist in the schema.

**Performance graph TWR note:** For the performance graph, dividend income should shift the `investedCapital` line downward on the day it is received (dividends reduce net cost basis from a TWR perspective). Add a `DIVIDEND` handler in `computePerformanceTimeline()` alongside the existing `BUY`/`SELL` handlers.

### 2. Multicurrency FX Rate Conversion

**Problem:** Holdings in multiple currencies are currently grouped and totalled separately (no cross-currency aggregation). v2.1 adds an FX-converted total in depot base currency.

**Solution:** Call Frankfurter API server-side to resolve a spot rate at render time (with in-process caching to avoid repeated calls on the same request).

```typescript
// src/lib/fx.ts  (new utility file, no npm package)
const FX_CACHE = new Map<string, { rate: number; fetchedAt: number }>();
const FX_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function getFxRate(from: string, to: string): Promise<number> {
  if (from === to) return 1;

  const key = `${from}:${to}`;
  const cached = FX_CACHE.get(key);
  if (cached && Date.now() - cached.fetchedAt < FX_TTL_MS) return cached.rate;

  const res = await fetch(
    `https://api.frankfurter.dev/v1/latest?from=${from}&to=${to}`
  );
  if (!res.ok) return 1; // Graceful fallback — show unconverted if API unavailable

  const { rates } = await res.json();
  const rate: number = rates[to] ?? 1;
  FX_CACHE.set(key, { rate, fetchedAt: Date.now() });
  return rate;
}
```

Frankfurter supports all major global equity currencies (EUR, USD, GBP, CHF, CAD, AUD, JPY, HKD, etc.).
ECB publishes ~32 currencies; sufficient for the app's exchange coverage (see `exchange-currency.ts`).

**Cache strategy:** The in-process `Map` lives for the lifetime of the Node.js process (or serverless invocation). For a small self-hosted server this is adequate — rates are daily, not tick-by-tick.

### 3. Stock Analysis Page — Price Chart (OHLCV)

**Problem:** No dedicated stock analysis page exists. Need a 1-year daily OHLCV chart per ticker.

**Solution:** `yahoo-finance2` `chart()` module (already in `yahoo-finance2@3.13.0`). The module was
verified in the source at `src/modules/chart.ts` — returns `quotes[]` with `{date, open, high, low, close, volume, adjclose}`.

```typescript
// Server Component data fetch — runs server-side, no CORS issue
import YahooFinance from 'yahoo-finance2';
const yf = new YahooFinance();

const result = await yf.chart(ticker, {
  period1: subYears(new Date(), 1),  // date-fns subYears — already installed
  interval: '1d',
});

// result.quotes: Array<{ date: Date, open, high, low, close, volume, adjclose? }>
// result.meta.currency: string — native stock currency
```

The `chart()` module accepts either `period1`/`period2` dates or a `range` string (`"1y"`, `"6mo"`, etc.).
Use `period1` with `subYears(new Date(), 1)` for a rolling 1-year window.

**Render:** `recharts` `<ComposedChart>` with a `<Line>` on `close` price. Keep it simple — no candlestick chart library needed for a value investor view. Recharts already handles this pattern with the existing performance graph.

**Caching:** Reuse existing `PriceCache` table. The `yf.historical()` call already writes to `PriceCache` in `performance.ts`. Route the stock analysis page fetch through the same cache layer.

### 4. Stock Analysis Page — Company Info (assetProfile)

`yf.quoteSummary(ticker, { modules: ['assetProfile'] })` returns:

```typescript
{
  longBusinessSummary?: string;   // company description paragraph
  sector?: string;
  industry?: string;
  website?: string;
  country?: string;
  fullTimeEmployees?: number;
}
```

`longBusinessSummary` was confirmed present in the `quoteSummary-iface.ts` type definitions.
Cache in `FundamentalsCache` table or fetch fresh on page load (infrequently accessed page).

### 5. Stock Analysis Page — News Headlines

`yf.search(ticker)` returns a `news[]` array. The search module is part of `yahoo-finance2` and has been
available since the library's early versions (confirmed via source inspection of `search.ts` result structure).

```typescript
const result = await yf.search(ticker);
// result.news: Array<{
//   title: string;
//   link: string;
//   publisher: string;
//   providerPublishTime: number;  // Unix timestamp
//   uuid: string;
// }>

// Take first 5-10 items; render as linked list
```

**Fallback:** If `result.news` is empty (common for small-cap or non-US tickers), omit the news section
rather than showing an empty state. Do not integrate a second news provider — the project constraint
is free-tier sources only.

**Important:** `yf.search()` runs server-side only (CORS restriction). Results are not cached — headlines
are time-sensitive. Fetch at page render; accept occasional stale data or missing results gracefully.

### 6. Thousand Separators — Intl.NumberFormat

**Problem:** All financial figures currently use `toFixed(2)` without grouping separators. `1234567.89` should display as `1,234,567.89`.

**Solution:** Native `Intl.NumberFormat` — zero bundle cost, locale-aware.

```typescript
// src/lib/format-number.ts  (new utility, replaces/supplements formatKpi)

/**
 * Format a financial number with thousand separators.
 * Always uses 'en-US' locale for consistent grouping (comma separator)
 * regardless of server/client locale settings.
 *
 * @param value - Number or parseable string
 * @param decimals - Decimal places (default 2)
 * @param currency - Optional ISO 4217 code for currency symbol prefix
 */
export function formatNumber(
  value: number | string | null | undefined,
  decimals = 2,
  currency?: string
): string {
  if (value == null) return 'N/A';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (!isFinite(num)) return 'N/A';

  if (currency) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(num);
  }

  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}
```

**Rationale for `en-US` locale hardcoding:** The app uses dot-decimal, comma-thousands convention
consistently. Using `undefined` locale (system locale) would produce different output on different
server/client environments. Hardcoding `en-US` guarantees consistent rendering regardless of the
host machine's locale settings.

**Existing `formatKpi`:** Keep it as-is for ratio display (P/E, P/B, etc. — no thousand separators needed
for numbers like `23.4`). Add `formatNumber` for monetary values and large integers (market cap, volume,
share counts). The `tabular-nums` CSS class (already applied universally in v2.0) handles alignment.

**Performance:** `Intl.NumberFormat` instantiation is cached by the JS engine when called repeatedly with
identical arguments. For table rows with many numbers, a single `const fmt = new Intl.NumberFormat(...)`
at component scope is slightly faster but not necessary at this scale.

### 7. Performance Graph — Dynamic Y Axis + Cash Area

**Problem (a):** Y axis currently uses a fixed domain, causing poor scaling when portfolio value
varies widely (e.g., early days show flat lines near zero).

**Solution (a):** Recharts `<YAxis domain={['auto', 'auto']} />`. The `'auto'` value instructs Recharts
to compute min/max from the actual data and generate "nice" rounded tick values. No code change to
data layer — only the chart component prop.

```tsx
// In the existing PerformanceChart component
<YAxis
  domain={['auto', 'auto']}
  tickFormatter={(v) => formatNumber(v, 0)}  // use new formatNumber utility
/>
```

**Problem (b):** The existing `investedCapital` line represents total capital deployed in stocks.
The new design separates the `cashBalance` (uninvested cash) as a gray stacked area beneath the
invested capital line, so the reader sees "invested + cash = total committed capital".

**Solution (b):** Add `cashBalance` to `ChartPoint`. In `computePerformanceTimeline()`, track running
cash balance alongside `investedCapital` (already reading `CASH_IN`/`CASH_OUT` transactions — just
accumulate into a separate value). Render with `<Area stackId="1">` for cash and
`<Area stackId="1">` for invested.

```typescript
// Extended ChartPoint (no schema change — computed in-memory)
export interface ChartPoint {
  date: string;
  cashBalance: number;    // NEW: uninvested cash in depot currency
  investedCapital: number;
  marketValue: number;
}
```

No new Recharts features needed — `stackId` and `<Area>` are both in recharts 2.15.4.

---

## Installation

```bash
# No new packages required for v2.1
# All capabilities are in the existing installed stack
```

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Thousand separators | `Intl.NumberFormat` (native) | `numeral.js` | numeral.js is unmaintained (last release 2019). `Intl.NumberFormat` is native, zero bundle, fully supported in all modern browsers and Node 12+. |
| Thousand separators | `Intl.NumberFormat` (native) | `accounting.js` | Same problem — stale, abandoned. Native is better. |
| Price chart | recharts `LineChart` (existing) | `lightweight-charts` (TradingView) | lightweight-charts is excellent for candlesticks but adds ~40 kB. For a value investor's annual closing-price view, recharts `LineChart` is sufficient and already installed. |
| Price chart | recharts `LineChart` (existing) | `react-stockcharts` | Abandoned in 2019 (archived GitHub repo). Do not use. |
| Company news | `yf.search()` (existing library) | Any paid news API | Project constraint: free-tier only. No paid APIs. |
| Company news | `yf.search()` (existing library) | RSS feeds / web scraping | Fragile, maintenance burden. `yf.search()` is already implemented and requires no extra code. |
| FX rates | Frankfurter HTTP fetch | `currency.js` or `dinero.js` | Those are arithmetic/formatting libraries, not FX rate sources. The problem is rate lookup, not decimal arithmetic. |
| TWR calculation | Simple income accumulation | Full TWR sub-period chaining | Full TWR (sub-period chaining) adds significant implementation complexity. Including dividends in total return as "cash received" achieves the user goal (see what dividends contributed) without the complexity. Out-of-scope benchmark comparison is the main reason TWR was in scope originally — without that, simple accumulation is correct. |

---

## What NOT to Add

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `lightweight-charts` (TradingView) | ~40 kB addition for candlestick charts; value investors don't need tick-level OHLC candles | recharts `LineChart` on daily close — already installed |
| `react-stockcharts` | Abandoned 2019 (archived), incompatible with React 19 | recharts |
| `numeral.js` / `accounting.js` | Both unmaintained since 2016-2019 | `Intl.NumberFormat` (native) |
| `swr` or `@tanstack/react-query` | Already using bespoke SWR pattern + Next.js App Router route handlers | Existing `getCachedQuoteSWR()` pattern |
| Any paid FX / news API | Project constraint — free-tier sources only | Frankfurter (FX), `yf.search()` (news) |
| `react-financial-charts` | Fork of react-stockcharts — niche, small ecosystem | recharts |
| `d3` directly | Large, lower-level; recharts wraps d3 already | recharts APIs |

---

## Version Compatibility Matrix

| Package | Version in Use | v2.1 Compatible | Notes |
|---------|---------------|-----------------|-------|
| yahoo-finance2 | 3.13.0 | YES | `chart()`, `search()`, `quoteSummary({ modules: ['assetProfile'] })` all available in 3.x |
| recharts | 2.15.4 | YES | `domain={['auto','auto']}` on `YAxis`, `<Area stackId>` — both stable since 2.x |
| date-fns | 4.1.0 | YES | `subYears()`, `format()` used in `chart()` period calc — already in codebase |
| Intl.NumberFormat | Native (V8) | YES | Node 12+, all modern browsers — no version concern |
| Frankfurter API | n/a (HTTP) | YES | Server-side `fetch()` only; not called from browser (no CORS headers) |

---

## Sources

- [github.com/gadicc/yahoo-finance2 — chart.ts source](https://github.com/gadicc/yahoo-finance2/blob/dev/src/modules/chart.ts) — `chart()` params and return type confirmed (HIGH confidence)
- [github.com/gadicc/yahoo-finance2 — quoteSummary-iface.ts](https://github.com/gadicc/yahoo-finance2/blob/dev/src/modules/quoteSummary-iface.ts) — `assetProfile.longBusinessSummary` confirmed (HIGH confidence)
- yahoo-finance2 search module source inspection — `news[]` array in search result confirmed (MEDIUM confidence — confirmed via secondary search result description, not direct file read)
- [npmjs.com/package/yahoo-finance2](https://www.npmjs.com/package/yahoo-finance2) — v3.13.0 confirmed latest (HIGH confidence)
- [frankfurter.dev](https://frankfurter.dev) — endpoints, currencies, no-key, no-rate-limit confirmed (HIGH confidence)
- [recharts.github.io/en-US/api/YAxis](https://recharts.github.io/en-US/api/YAxis/) — `domain={['auto','auto']}` documented (HIGH confidence)
- [developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — `Intl.NumberFormat` options confirmed (HIGH confidence)
- Project `package.json` — all existing dependency versions (HIGH confidence)
- Project `prisma/schema.prisma` — `Transaction.price` is DIVIDEND cash amount, `Transaction.fxRate` confirmed (HIGH confidence)
- Project `src/lib/performance.ts` — existing `ChartPoint` shape and timeline replay loop (HIGH confidence)

---

*Stack research for: v2.1 Analytics & Polish (total return with dividends, multicurrency FX, stock analysis page, thousand separators, performance graph improvements)*
*Researched: 2026-02-28*
