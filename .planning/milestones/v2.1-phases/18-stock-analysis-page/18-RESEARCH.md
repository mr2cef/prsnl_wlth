# Phase 18: Stock Analysis Page - Research

**Researched:** 2026-03-01
**Domain:** Next.js RSC page routing, Recharts charting, Yahoo Finance historical API, company profile data, navigation rewiring
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **Route:** `/stocks/[ticker]` — per-ticker stock analysis page
- **Page layout:** Single scroll page, all sections stacked vertically, no tabs
- **Page header:** Ticker + company name + current price + daily change (absolute + %) with green/red coloring
- **Section order:** Price chart → Company info → Fundamentals → DCF calculator
- **DCF:** Embedded inline using existing `dcf-calculator` component (not linked out)
- **Ticker search in header:** Yahoo Finance live search (same pattern as existing `/dcf` landing page) — allows jumping to another ticker
- **Loading skeletons:** Render page structure immediately with skeleton placeholders for cold loads
- **Position card:** If user owns this stock, show aggregated position across all depots (total qty, weighted avg cost, total market value, P&L)
- **Watchlist toggle:** Badge shows "Watching" if on watchlist, click to toggle
- **Buy button:** Opens existing `AddTransactionDialog` pre-filled with ticker and current price; depot selection if multiple depots
- **Price chart time ranges:** 1M, 3M, 6M, 1Y, 5Y, 10Y, Total
- **On-demand backfill:** When selected range has missing PriceCache data, fetch from Yahoo and cache
- **Chart interactions:** Crosshair + tooltip on hover (vertical line, date + price + volume); volume bars below price line
- **Chart header summary:** "+$23.40 (+14.7%)" relative to start of selected range, green/red colored
- **Fundamentals:** All 9 KPIs (P/E, P/B, D/E, EV/EBITDA, Dividend Yield, EPS, Revenue, FCF, Market Cap); raw numbers only; missing = dash (—); "Updated X ago" near section header
- **Company info:** `longBusinessSummary` from Yahoo Finance `assetProfile`; sector and industry from Stock model
- **Navigation:** All ticker links in holdings and watchlist redirect to `/stocks/[ticker]`; `/dcf/[ticker]` redirects to `/stocks/[ticker]`; new "Stocks" sidebar entry; `/dcf` search page moved to `/stocks`; `/dcf` redirects to `/stocks`

### Claude's Discretion

- Chart type (line vs area) and default time range
- KPI layout style (grid of cards vs table)
- Exact depot selector UX for the Buy button (dropdown vs dialog)
- Loading skeleton design
- Company description truncation/expansion
- Page responsive layout at different screen widths

### Deferred Ideas (OUT OF SCOPE)

- News feed on the stock analysis page
- Analyst ratings / price targets
- Earnings calendar / upcoming events
- Peer comparison (compare KPIs to sector average)
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| STCK-01 | Stock analysis page per ticker shows 1-year historical price chart from PriceCache data | PriceCache has `ticker`, `date`, `close`, `volume`, `currency` columns. `yf.historical()` already used in `performance.ts` for backfill. Recharts `ComposedChart` + `Area`/`Bar` covers price line + volume bars. Time-range selector triggers on-demand backfill via new API route. |
| STCK-02 | Fundamentals card displays all cached KPIs (P/E, P/B, D/E, EV/EBITDA, Div Yield, EPS, Revenue, FCF, Market Cap) | All 9 fields already in `FundamentalsCache` model. `fetchedAt` field provides "Updated X ago" timestamp. RSC page queries `fundamentalsCache.findUnique`. `formatKpi` and `formatNumber` handle display. |
| STCK-03 | DCF calculator accessible from stock analysis page (existing functionality relocated or linked) | Existing `DcfCalculator` component is fully self-contained with props `{ticker, apiDefaults, savedOverride, currentPrice, currency}`. RSC page queries same data as `/dcf/[ticker]/page.tsx` and passes props directly. No changes needed to component. |
| STCK-04 | Company description and sector/industry from Yahoo Finance assetProfile | `yahoo-finance2` `quoteSummary` supports `assetProfile` module (verified). `AssetProfile.longBusinessSummary` is the description field. `sector` and `industry` already exist on the `Stock` Prisma model — populated by Yahoo but not by the current `getFundamentals` path. Need to add `assetProfile` to the `quoteSummary` call in `yahoo-provider.ts` and store `longBusinessSummary` in either `FundamentalsCache` (add column) or a new fetch pattern. |
</phase_requirements>

---

## Summary

Phase 18 creates a new `/stocks/[ticker]` RSC page that consolidates price chart, company info, fundamentals, and DCF calculator into a single destination. The project already has all the infrastructure needed: `PriceCache` stores historical data, `FundamentalsCache` has the 9 KPIs, the `DcfCalculator` component is fully reusable, and `yf.historical()` is already in production use for performance chart backfill. The ticker search pattern (debounced API call to `/api/stocks/search`) is duplicated in both `dcf/page.tsx` and `watchlist`, so it can be extracted or copied. Recharts (`ComposedChart` + `Area` + `Bar`) covers the price chart + volume bars, and the existing `DepotPerformanceChart` demonstrates the crosshair tooltip pattern via `<Tooltip content={<Custom />} />`.

The one new data requirement is the company description (`longBusinessSummary`) from Yahoo Finance `assetProfile`. This field is NOT currently fetched or stored. The `FundamentalsCache` schema needs a new `description` column (nullable `String`), and `StockFundamentals` interface needs the field, and `yahoo-provider.ts` must add `assetProfile` to its `quoteSummary` call. This is a straightforward one-column migration (SQLite `ALTER TABLE`).

The navigation rewiring is entirely mechanical: update `app-shell.tsx` nav array, add `/stocks` directory structure, and add Next.js redirects (`/dcf` → `/stocks`, `/dcf/[ticker]` → `/stocks/[ticker]`) via `next.config.ts`. Holdings and watchlist table links change from `/dcf/[ticker]` to `/stocks/[ticker]`.

**Primary recommendation:** Build as a Next.js RSC page at `src/app/(app)/stocks/[ticker]/page.tsx` that queries all data in parallel (price chart, fundamentals, DCF override, position, watchlist status) and passes pre-serialized data to client components. Add `description` column to `FundamentalsCache` schema and extend the Yahoo provider. Use Recharts `ComposedChart` for the price chart with `Area` + `Bar` layers matching the existing chart style.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| recharts | 2.15.4 | Price chart + volume bars | Already in project; `ComposedChart` supports mixed chart types |
| yahoo-finance2 | 3.13.0 | Historical price backfill + assetProfile | Already the project's primary data provider |
| date-fns | 4.1.0 | Date arithmetic for range selectors | Already in project; used in performance chart |
| next (App Router) | 16.1.6 | RSC page + `redirect()` for route migration | Project standard |
| prisma | 7.4.1 | PriceCache queries, FundamentalsCache | Project ORM |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @/components/ui/skeleton | shadcn | Loading skeleton placeholders | Cold load (first-time ticker visit) |
| @/components/ui/badge | shadcn | Watchlist "Watching" badge | Status indicator |
| @/lib/format | local | `formatCurrency`, `formatNumber`, `formatPercent` | All number display |
| @/lib/format-kpi | local | `formatKpi` | KPI null-safe display |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Recharts `ComposedChart` | Lightweight SVG hand-rolled | Recharts already in bundle; consistent with existing charts |
| Adding `description` to `FundamentalsCache` | New `AssetProfileCache` model | Single column addition is simpler; description fits conceptually with fundamentals |

**Installation:** No new packages needed — all dependencies already in project.

---

## Architecture Patterns

### Recommended Project Structure
```
src/app/(app)/stocks/
├── page.tsx                  # /stocks landing — search page (copy/adapt from /dcf/page.tsx, navigate to /stocks/[ticker])
└── [ticker]/
    └── page.tsx              # /stocks/[ticker] RSC — fetches all data, renders sections

src/components/
├── stock-price-chart.tsx     # "use client" — Recharts chart with time-range selectors + backfill
├── stock-fundamentals-card.tsx # Pure display card for 9 KPIs
└── stock-position-card.tsx   # "use client" or pure — user's position across depots
```

### Pattern 1: RSC Page Data Fetching
**What:** The `/stocks/[ticker]/page.tsx` RSC fetches all data in a single `Promise.all` — auth, price chart points, fundamentals, DCF override, position, watchlist status.
**When to use:** All data is available server-side; no need for client-side loading states for initial data.

```typescript
// src/app/(app)/stocks/[ticker]/page.tsx (RSC)
export default async function StockAnalysisPage({ params }) {
  const { ticker } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const upper = ticker.toUpperCase();

  const [priceRows, fundamentalsRow, overrideRow, priceRow, watchlistEntry, userHoldings] =
    await Promise.all([
      // Price chart: last 1Y from PriceCache (default range)
      prisma.priceCache.findMany({
        where: { ticker: upper, date: { gte: oneYearAgo } },
        orderBy: { date: "asc" },
        select: { date: true, close: true, volume: true, currency: true },
      }),
      prisma.fundamentalsCache.findUnique({ where: { ticker: upper } }),
      prisma.dcfOverride.findUnique({
        where: { userId_ticker: { userId: session.user.id, ticker: upper } }
      }),
      prisma.priceCache.findFirst({
        where: { ticker: upper },
        orderBy: { date: "desc" },
        select: { close: true, currency: true },
      }),
      prisma.watchlistEntry.findUnique({
        where: { userId_ticker: { userId: session.user.id, ticker: upper } },
        select: { id: true },
      }),
      // Position across all user depots
      prisma.transaction.findMany({
        where: {
          ticker: upper,
          depot: { ownerId: session.user.id },
        },
        include: { depot: { select: { id: true, name: true, currency: true } } },
        orderBy: { date: "asc" },
      }),
    ]);
  // Serialize and pass to client components...
}
```

### Pattern 2: Price Chart Client Component with On-Demand Backfill
**What:** `StockPriceChart` is a `"use client"` component that receives initial 1Y data from RSC, and fetches additional data when the user selects a different time range.
**When to use:** Range selector changes require fetching historical data not yet in the page's initial props.

```typescript
// src/components/stock-price-chart.tsx
"use client";
// Props from RSC: initialData (1Y), ticker, currency
// On range change: fetch /api/stocks/[ticker]/price-history?from=&to=
// Display: ComposedChart with Area (price) + Bar (volume in secondary axis)
```

The API route `/api/stocks/[ticker]/price-history` queries PriceCache for the range. If coverage is insufficient (< 50% of calendar days), it calls `yf.historical()`, writes to PriceCache, and returns the data. This is the same backfill pattern already used in `performance.ts`.

### Pattern 3: Recharts Crosshair Tooltip
**What:** Recharts `<Tooltip>` with `cursor={{ stroke: "var(--border)", strokeWidth: 1, strokeDasharray: "none" }}` and a custom content component renders a vertical crosshair line with a floating tooltip.
**When to use:** Any interactive chart with hover state.

```typescript
// From existing pattern in depot-performance-chart.tsx:
<Tooltip
  content={<CustomStockTooltip />}
  cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
/>
```

`cursor` prop on `<Tooltip>` controls the vertical crosshair line. Recharts renders it as an SVG line — no custom SVG needed.

### Pattern 4: Next.js Redirects for Route Migration
**What:** `next.config.ts` `redirects()` array for `/dcf` → `/stocks` and `/dcf/:ticker` → `/stocks/:ticker`.
**When to use:** Old routes must remain accessible to avoid broken bookmarks/links.

```typescript
// next.config.ts
async redirects() {
  return [
    { source: "/dcf", destination: "/stocks", permanent: true },
    { source: "/dcf/:ticker", destination: "/stocks/:ticker", permanent: true },
  ];
}
```

Permanent (308) redirects mean browsers cache the redirect after first visit.

### Pattern 5: Watchlist Toggle (Client-Side Mutation)
**What:** A client button that calls `POST /api/watchlist/entries` or `DELETE /api/watchlist/entries/[id]` and flips local state.
**When to use:** The watchlist toggle needs immediate feedback without a full page refresh.

Initial watchlist status is passed as a prop from the RSC (the `watchlistEntry.id` if watching, null if not). Client component holds the toggled state.

### Anti-Patterns to Avoid
- **Fetching price history on every page load:** Only fetch 1Y from PriceCache in RSC. Other ranges are fetched client-side on demand.
- **Direct provider calls from page.tsx:** All Yahoo Finance calls go through the service layer (`getCachedQuote`, `getCachedFundamentals`) or new price-history route — never raw `yf.*` calls in page/route files.
- **Unconverted Decimal/BigInt across RSC boundary:** All Prisma `Decimal` and `BigInt` values must be `.toNumber()` / `Number()` before passing as props.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Debounced ticker search | Custom debounce in page header | Copy `dcf/page.tsx` search pattern (or extract to shared component) | Same pattern already proven; 300ms debounce, blur close |
| KPI display with null handling | Custom null-check logic | `formatKpi(value)` from `@/lib/format-kpi` | Returns "N/A" for null/NaN, delegates to `formatNumber` for compact notation |
| BigInt/Decimal serialization | Custom serializer | `Number(bigIntValue)` / `.toNumber()` for Decimal in RSC | Standard pattern used throughout project |
| Volume bars in chart | Separate chart instance | Recharts `Bar` in same `ComposedChart` on `yAxisId="volume"` with hidden volume axis | Single chart DOM node, shared hover state |
| "Updated X ago" | Custom date distance | `date-fns` `formatDistanceToNow(fundamentalsRow.fetchedAt)` | Already in bundle, handles edge cases |

**Key insight:** Every individual piece already exists in this codebase. The work is composition and wiring, not new infrastructure.

---

## Common Pitfalls

### Pitfall 1: Company Description Not Stored
**What goes wrong:** The page queries `FundamentalsCache` but `longBusinessSummary` is not in the schema, so description is always null.
**Why it happens:** Current `getFundamentals()` in `yahoo-provider.ts` requests `financialData`, `defaultKeyStatistics`, `summaryDetail` modules — not `assetProfile`.
**How to avoid:** Add `description String?` to `FundamentalsCache` Prisma model. Add `assetProfile` to the `quoteSummary` modules array in `yahoo-provider.ts`. Add `description` field to `StockFundamentals` interface. Update `writeFundamentalsCache()` to write it. Run `prisma migrate dev`.
**Warning signs:** If description is always "—" for all tickers, check that `assetProfile` module is in the `quoteSummary` call.

### Pitfall 2: Missing PriceCache Data for Wide Ranges (5Y, 10Y, Total)
**What goes wrong:** User selects 10Y range but PriceCache only has ~1Y of data. The chart shows a flat/empty area for older dates.
**Why it happens:** PriceCache is populated daily by the quote cache system (one point per day). Historical data before the app started recording isn't there.
**How to avoid:** The on-demand backfill pattern (same as `performance.ts`) uses `yf.historical()` to fill gaps. The `/api/stocks/[ticker]/price-history` route must detect coverage < 50% and trigger backfill before returning data.
**Warning signs:** Chart renders fewer points than the selected range span.

### Pitfall 3: RSC Boundary BigInt/Decimal Serialization
**What goes wrong:** `TypeError: Do not know how to serialize a BigInt` in the browser console.
**Why it happens:** `FundamentalsCache.revenue`, `freeCashFlow`, `marketCap` are Prisma `BigInt`. `PriceCache.close` is Prisma `Decimal`. Both cannot cross the RSC boundary without conversion.
**How to avoid:** In `page.tsx`, convert all values before passing as props:
```typescript
revenue: fundamentalsRow?.revenue != null ? Number(fundamentalsRow.revenue) : null,
close: priceRow?.close?.toNumber() ?? null,
```
The existing `/dcf/[ticker]/page.tsx` demonstrates this exact pattern.
**Warning signs:** `JSON.stringify` error or hydration mismatch.

### Pitfall 4: Daily Price Data Gaps (Weekends/Holidays)
**What goes wrong:** The chart shows gaps or flat lines for weekends and market holidays.
**Why it happens:** Yahoo Finance only returns trading day data; PriceCache has no entry for non-trading days.
**How to avoid:** In the Recharts chart, use `connectNulls={true}` on the `<Area>` component. The chart will draw a straight line across gaps, which is the correct behavior for a price chart.
**Warning signs:** Visible gaps in the chart line on weekly charts.

### Pitfall 5: Position Card Crosses Multiple Depot Currencies
**What goes wrong:** User has AAPL in EUR depot and USD depot. The position card sums quantities correctly but market values are apples-to-oranges.
**Why it happens:** The position card must aggregate across depots that may have different base currencies.
**How to avoid:** The position card should display per-depot breakdown (each depot row in its own currency) rather than a single aggregated market value. Total quantity can still be summed (same stock). Avoid cross-currency aggregation for P&L/market value at this stage.

### Pitfall 6: `pathname.startsWith` Conflict in AppShell Nav
**What goes wrong:** Adding `/stocks` nav entry causes `/stocks/[ticker]` to also match `/stocks`, making both nav items active.
**Why it happens:** `pathname.startsWith(href)` on `/stocks` matches `/stocks/AAPL`.
**How to avoid:** This is the existing `startsWith` behavior — it works correctly for nested routes. The nav item `/stocks` SHOULD be active when on `/stocks/AAPL`. No issue here — just confirming the existing pattern is intentional.

### Pitfall 7: Recharts Volume Bar Y-Axis Scale
**What goes wrong:** Volume bars (e.g., 10M shares) dwarf the price axis (e.g., $150), making the price line invisible.
**Why it happens:** Sharing a single Y-axis between price and volume combines incompatible scales.
**How to avoid:** Use `yAxisId="price"` on the `<Area>` and `yAxisId="volume"` on the `<Bar>`. Add two `<YAxis>` elements — hide the volume axis (`hide={true}`) to prevent clutter while still rendering volume bars at their proper proportion to each other.

---

## Code Examples

### Querying PriceCache for a Date Range
```typescript
// Source: Prisma schema + existing cache.ts patterns
const oneYearAgo = new Date();
oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

const priceRows = await prisma.priceCache.findMany({
  where: {
    ticker: upper,
    date: { gte: oneYearAgo },
  },
  orderBy: { date: "asc" },
  select: { date: true, close: true, volume: true, currency: true },
});

// Serialize: Decimal.toNumber(), Date.toISOString()
const chartData = priceRows.map((row) => ({
  date: row.date.toISOString().slice(0, 10),
  close: row.close?.toNumber() ?? null,
  volume: row.volume ?? null,
}));
```

### Yahoo Finance Historical Backfill (already in performance.ts)
```typescript
// Source: src/lib/performance.ts lines 96-128
const historical = await yf.historical(ticker, {
  period1: rangeStart,
  period2: rangeEnd,
  interval: "1d",
});
// Returns: Array<{ date: Date, open, high, low, close, volume, adjClose }>

// Batch upsert pattern (SQLite doesn't support skipDuplicates in createMany)
await prisma.$transaction(
  priceData.map((row) =>
    prisma.priceCache.upsert({
      where: { ticker_date: { ticker: row.ticker, date: row.date } },
      update: {},
      create: row,
    })
  )
);
```

### Adding assetProfile to yahoo-provider.ts
```typescript
// Add 'assetProfile' to the modules array
result = await yf.quoteSummary(ticker, {
  modules: ['financialData', 'defaultKeyStatistics', 'summaryDetail', 'assetProfile'],
});

// Extract description from result
description: result?.assetProfile?.longBusinessSummary ?? null,
```

### Recharts ComposedChart with Price Area + Volume Bars
```typescript
// Source: Recharts documentation + existing depot-performance-chart.tsx pattern
<ComposedChart data={chartData}>
  <defs>
    <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
      <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
      <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
    </linearGradient>
  </defs>

  <XAxis dataKey="date" tickFormatter={(d) => format(parseISO(d), "MMM yy")} />
  <YAxis yAxisId="price" domain={["auto", "auto"]} />
  <YAxis yAxisId="volume" hide={true} />

  <Tooltip
    content={<StockTooltip />}
    cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
  />

  {/* Volume bars behind price line */}
  <Bar yAxisId="volume" dataKey="volume" fill="hsl(var(--muted-foreground)/0.3)" />

  {/* Price area */}
  <Area
    yAxisId="price"
    dataKey="close"
    stroke="hsl(var(--chart-1))"
    strokeWidth={2}
    fill="url(#priceGradient)"
    dot={false}
    connectNulls={true}
  />
</ComposedChart>
```

### Schema Migration: Add description to FundamentalsCache
```prisma
// prisma/schema.prisma — FundamentalsCache model
model FundamentalsCache {
  ticker            String   @id
  // ... existing fields ...
  description       String?  // longBusinessSummary from Yahoo assetProfile
  fetchedAt         DateTime
  stock             Stock    @relation(fields: [ticker], references: [ticker])
}
```
Run: `npx prisma migrate dev --name add-fundamentals-description`

### DCF Calculator Reuse (no changes needed)
```typescript
// Exact same props as /dcf/[ticker]/page.tsx — just embed in the page
<DcfCalculator
  ticker={upperTicker}
  apiDefaults={apiDefaults}
  savedOverride={savedOverride}
  currentPrice={currentPrice}
  currency={currency}
/>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `/dcf/[ticker]` as primary per-ticker page | `/stocks/[ticker]` as primary; `/dcf/[ticker]` redirects | Phase 18 | All ticker links updated; one canonical URL |
| Company description not stored | `FundamentalsCache.description` column | Phase 18 | Requires schema migration + Yahoo provider update |
| DCF-only per-ticker view | Full analysis page with chart + company info + fundamentals + DCF | Phase 18 | Richer context for value investors |

**Deprecated/outdated:**
- `/dcf` landing page: replaced by `/stocks` landing with same UI, router pointing to `/stocks/[ticker]`
- `/dcf/[ticker]` route: replaced by `/stocks/[ticker]`; old route becomes a permanent redirect

---

## Open Questions

1. **Where to store company description: FundamentalsCache vs Stock model**
   - What we know: `Stock` already has `sector` and `industry`. `FundamentalsCache` has the other financial data. `longBusinessSummary` is returned by Yahoo's `assetProfile` module.
   - What's unclear: Should description be on `Stock` (stable company info) or `FundamentalsCache` (refreshed with other financials)?
   - Recommendation: Add to `FundamentalsCache` — it shares the same TTL (7-day refresh), the `fetchedAt` timestamp applies to it, and it avoids a separate query. `Stock.sector` and `Stock.industry` are already populated by a different path in `writePriceCache`/`writeFundamentalsCache` — description follows the same update frequency as fundamentals.

2. **Position card cross-currency P&L aggregation**
   - What we know: The position card should show total qty, weighted avg cost, market value, P&L. Users may own the same stock in depots with different base currencies.
   - What's unclear: Whether to use FX rates to unify currencies or show per-depot breakdown.
   - Recommendation: Show per-depot breakdown (one row per depot) with native currencies. Avoid cross-currency P&L totals — inconsistent with the project's "no forced FX aggregation" principle.

3. **Buy button depot selector: how to get all user depots**
   - What we know: `AddTransactionDialog` requires a `depotId`. The stock analysis page is not depot-scoped.
   - What's unclear: Whether to select a depot inline (dropdown) or navigate to the depot first.
   - Recommendation: If user has one depot, pre-select it. If multiple depots, show a `<Select>` dropdown above the form in the dialog. The RSC page can query `prisma.depot.findMany({ where: { ownerId: session.user.id }, select: { id: true, name: true } })` and pass the list as a prop.

---

## Validation Architecture

> nyquist_validation is not set (absent from config.json) — this section is skipped.

---

## Implementation Checklist (for planner)

The following changes are required and can be decomposed into plans:

**Plan A: Schema + Provider (data foundation)**
1. Add `description String?` to `FundamentalsCache` in `prisma/schema.prisma`
2. Add `description: string | null` to `StockFundamentals` interface in `provider.ts`
3. Add `assetProfile` module to `quoteSummary` call in `yahoo-provider.ts`; extract `longBusinessSummary`
4. Update `writeFundamentalsCache()` in `cache.ts` to write `description`
5. Run `prisma migrate dev`

**Plan B: `/stocks` routing + navigation**
1. Create `src/app/(app)/stocks/page.tsx` — copy/adapt `/dcf/page.tsx`, navigate to `/stocks/[ticker]`
2. Add redirects to `next.config.ts`: `/dcf` → `/stocks`, `/dcf/:ticker*` → `/stocks/:ticker*`
3. Update `app-shell.tsx`: replace `{ href: "/dcf", label: "DCF", icon: Calculator }` with `{ href: "/stocks", label: "Stocks", icon: BarChart2 }`
4. Update `holdings-table.tsx` link: `/dcf/${row.ticker}` → `/stocks/${row.ticker}`
5. Update `watchlist-table.tsx` link: `/dcf/${row.ticker}` → `/stocks/${row.ticker}`

**Plan C: Price chart client component**
1. Create `src/components/stock-price-chart.tsx` — client component with range selectors (1M/3M/6M/1Y/5Y/10Y/Total)
2. Create `src/app/api/stocks/[ticker]/price-history/route.ts` — queries PriceCache, backfills from Yahoo when needed
3. Chart: `ComposedChart` + `Area` (price) + `Bar` (volume) + `<Tooltip cursor>` for crosshair

**Plan D: `/stocks/[ticker]` RSC page**
1. Create `src/app/(app)/stocks/[ticker]/page.tsx`
2. Parallel data fetch: price rows, fundamentals, DCF override, latest price, watchlist status, user's holdings transactions
3. Compute position data (aggregate holdings across depots using `computeHoldings`)
4. Render: page header, position card (if owned), watchlist toggle, buy button, `<StockPriceChart>`, company info section, fundamentals card, `<DcfCalculator>`

---

## Sources

### Primary (HIGH confidence)
- Codebase: `src/lib/performance.ts` — `yf.historical()` usage, PriceCache backfill pattern (verified working in Phase 16)
- Codebase: `src/app/(app)/dcf/[ticker]/page.tsx` — exact RSC pattern for DcfCalculator data loading
- Codebase: `src/components/depot-performance-chart.tsx` — Recharts `ComposedChart` + custom tooltip + crosshair cursor pattern
- Codebase: `prisma/schema.prisma` — confirmed FundamentalsCache fields (all 9 KPIs + no description column)
- Codebase: `src/lib/stock/yahoo-provider.ts` — confirmed current `quoteSummary` modules; `assetProfile` not yet included
- `node_modules/yahoo-finance2` TypeScript definitions — confirmed `AssetProfile.longBusinessSummary` field name
- Codebase: `src/components/app-shell.tsx` — nav array to update; `pathname.startsWith` active detection pattern
- Codebase: `node_modules/recharts/lib/index.js` — confirmed `Bar`, `ComposedChart`, `ReferenceLine`, `Brush` all available in recharts 2.15.4

### Secondary (MEDIUM confidence)
- `recharts` docs pattern: dual `yAxisId` for price + volume (standard recharts multi-axis pattern; confirmed via API surface in node_modules types)
- Next.js `redirects()` in `next.config.ts` — standard App Router pattern; syntax verified against existing `next.config.ts` structure

### Tertiary (LOW confidence)
- None — all key findings verified against codebase

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in project, verified in node_modules
- Architecture: HIGH — all patterns derived from existing working code in the same codebase
- Pitfalls: HIGH — identified from examining actual data models, serialization patterns, and chart usage in the codebase
- Data gaps: HIGH — confirmed `assetProfile`/`description` is not stored by inspecting schema and yahoo-provider

**Research date:** 2026-03-01
**Valid until:** 2026-04-01 (stable stack)
