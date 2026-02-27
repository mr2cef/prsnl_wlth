# Phase 7: Performance Graph - Research

**Researched:** 2026-02-27
**Domain:** On-demand portfolio performance computation + recharts area/line chart + KPI score cards
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Chart presentation**
- Area + line combo: invested capital as subtle filled area, market value as bold line on top
- Color-coded gap fill: green when market value > invested, red when below — instantly shows profit/loss periods
- Full-detail tooltip on hover: date, invested capital, market value, absolute gain/loss, and percentage gain/loss

**KPI score cards**
- Positioned above the chart as a row of cards
- Return-focused metrics: total return %, annualized return (CAGR), total invested, current market value, absolute gain/loss — as many KPIs as can fit
- KPIs update when time range changes (follow the selected range, not always all-time)
- Green/red color coding on gain/loss values (green positive, red negative)
- Mobile layout: Claude's discretion (2-column grid or horizontal scroll based on existing patterns)

**Data strategy**
- No snapshot table or nightly job — compute on-demand from transactions + historical prices
- Replay transaction history to build a daily timeline of invested capital and market value
- Use PriceCache + yahoo-finance2 fallback for historical prices
- Skip days where no price data is available (chart gaps, not errors)
- Score cards compute from today's data (current holdings + current prices)

**Time range & interaction**
- Time range preset buttons: 1M, 3M, 6M, 1Y, All
- Default view: All time (full history)
- Brush/scrubber below the chart for custom date range selection
- Presets + brush — both available

### Claude's Discretion
- Mobile score card layout pattern
- Loading skeleton design
- Exact chart colors, spacing, typography within the design system
- Brush/scrubber implementation details
- How to handle sparse early data in the chart

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PERF-01 | User can see a performance graph for each depot showing invested capital vs. current market value over time | Recharts ComposedChart with Area + Line, on-demand computation via transaction replay + PriceCache historical lookup |
| PERF-02 | Performance graph shows a "History starts accumulating from today" placeholder on depots with no snapshot data yet — NOTE: per CONTEXT.md the user pivoted away from snapshots; PERF-02 means no computable history yet (no transactions), not no snapshots | Conditional render: if `chartData.length === 0` show placeholder card instead of chart |
</phase_requirements>

---

## Summary

Phase 7 adds a performance graph to each depot page. The user decision (captured in CONTEXT.md) supersedes the original PERF-02 wording: there is **no snapshot table and no nightly job**. History is computed on-demand by replaying transactions against PriceCache historical data from `yahoo-finance2`. The DepotSnapshot table already exists in the Prisma schema (written during Phase 3) but will **not** be used for this phase — the on-demand approach is what was decided.

The chart is a Recharts `ComposedChart` with two series: a subtle `Area` (invested capital) and a bold `Line` (market value), with a dynamic reference fill between them (green above zero gain, red below). KPI score cards sit above the chart and recompute when the time range selection changes. A `Brush` component provides the scrubber; preset buttons (1M, 3M, 6M, 1Y, All) control the visible domain.

The core complexity is in the **data computation**: for each calendar day from the first transaction to today, replay all transactions up to that day with `computeHoldings`, then look up historical close prices from PriceCache (via `yf.historical()`). Days with no price data are skipped (natural gaps in chart). This computation can take 1–3 seconds for large histories and must run server-side (RSC) or be exposed via a JSON API route if client-side range switching is needed.

**Primary recommendation:** Implement the computation as a server action or API route returning `{ date, investedCapital, marketValue }[]`, then render with Recharts `ComposedChart` in a `"use client"` component. Use shadcn `card` wrappers for KPI score cards above the chart. Install the shadcn `chart` component (wraps recharts with CSS variable theming).

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| recharts | 2.15.4 (already installed as transitive dep) | Chart rendering — ComposedChart, Area, Line, Brush, XAxis, YAxis, Tooltip | Industry standard React chart library; already present |
| shadcn chart component | install via `npx shadcn@latest add chart` | CSS variable theming wrapper, ChartContainer, ChartTooltip | Consistent with existing shadcn component pattern |
| yahoo-finance2 | 3.13.0 (installed) | `yf.historical()` for per-ticker date-range price lookup | Already integrated, provides `period1`/`period2` historical OHLCV |
| date-fns | 4.1.0 (installed) | Date arithmetic (addDays, format, eachDayOfInterval), chart axis formatting | Already installed |
| Prisma / PriceCache | existing schema | Batch historical price lookup before calling yahoo | PriceCache.findMany with ticker+date range is fast |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Prisma.Decimal | existing | Arithmetic for invested capital running total | All money math must use Decimal, not float |
| `computeHoldings` in `src/lib/holdings.ts` | existing | Re-used to replay holdings state at any point in time | Must accept transactions filtered to `date <= targetDate` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| recharts ComposedChart | Recharts AreaChart with two Areas | ComposedChart gives cleaner Area+Line separation; area with fill on invested, line on market value |
| On-demand API route | Pre-computed on page server render | API route needed if time-range preset buttons change data; page server render sufficient only if all data is passed at once |

**Installation:**
```bash
npx shadcn@latest add chart
```
This installs `src/components/ui/chart.tsx` and adds recharts as a direct dep (it's already a transitive dep at 2.15.4 — no version conflict expected).

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   └── performance.ts          # computePerformanceTimeline() pure function
├── app/api/depots/[id]/
│   └── performance/route.ts    # GET returns ChartPoint[] as JSON
├── components/
│   ├── depot-performance-chart.tsx  # "use client" — recharts chart + brush + range buttons
│   └── depot-kpi-cards.tsx          # "use client" — KPI score card row
└── app/(app)/depots/[id]/
    └── page.tsx                # Add <DepotPerformanceSection depotId={id} /> below holdings
```

### Pattern 1: On-Demand Computation via API Route

**What:** The depot page renders an RSC shell that imports `<DepotPerformanceSection>` (client component). On mount (and on range change), the client fetches `/api/depots/[id]/performance?from=YYYY-MM-DD&to=YYYY-MM-DD` which returns `{ date, investedCapital, marketValue }[]` as plain JSON.

**When to use:** This approach supports time-range preset button interactions (1M, 3M, 6M, 1Y, All) without a full page reload.

**API route implementation outline:**
```typescript
// src/app/api/depots/[id]/performance/route.ts
// Source: codebase pattern from src/app/api/depots/[id]/route.ts

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { computePerformanceTimeline } from "@/lib/performance";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });

  // Verify depot access (owner | shared | public)
  const depot = await prisma.depot.findFirst({ where: { id, OR: [...] } });
  if (!depot) return new Response("Not Found", { status: 404 });

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") ? new Date(searchParams.get("from")!) : undefined;
  const to = searchParams.get("to") ? new Date(searchParams.get("to")!) : new Date();

  const transactions = await prisma.transaction.findMany({
    where: { depotId: id },
    orderBy: { date: "asc" },
  });

  const timeline = await computePerformanceTimeline(transactions, depot.currency, from, to);

  // Serialize — dates as ISO strings, Decimal as numbers (avoid BigInt serialization issue)
  return Response.json(timeline.map(p => ({
    date: p.date.toISOString().slice(0, 10),
    investedCapital: p.investedCapital,
    marketValue: p.marketValue,
  })));
}
```

### Pattern 2: computePerformanceTimeline() — Core Algorithm

**What:** Pure async function that builds the daily timeline. Runs server-side.

```typescript
// src/lib/performance.ts

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import YahooFinance from "yahoo-finance2";
import { computeHoldings } from "@/lib/holdings";
import { eachDayOfInterval, startOfDay } from "date-fns";

export interface ChartPoint {
  date: Date;
  investedCapital: number;  // serialize Decimal → number here
  marketValue: number;
}

export async function computePerformanceTimeline(
  transactions: TxnWithDate[],   // full depot transactions, sorted ASC
  depotCurrency: string,
  from?: Date,
  to: Date = new Date(),
): Promise<ChartPoint[]> {
  if (transactions.length === 0) return [];

  const firstDate = startOfDay(transactions[0].date);
  const rangeStart = from ? startOfDay(from) : firstDate;
  const rangeEnd = startOfDay(to);

  // Build list of all unique tickers ever held
  const allTickers = [...new Set(
    transactions.filter(t => t.ticker).map(t => t.ticker!)
  )];

  // Batch-fetch all PriceCache rows for the date range in one query
  const priceCacheRows = await prisma.priceCache.findMany({
    where: {
      ticker: { in: allTickers },
      date: { gte: rangeStart, lte: rangeEnd },
    },
    select: { ticker: true, date: true, close: true, currency: true },
  });

  // Build map: ticker+dateString → close price (in original currency)
  const priceMap = new Map<string, { close: number; currency: string }>();
  for (const row of priceCacheRows) {
    if (row.close != null) {
      const key = `${row.ticker}:${row.date.toISOString().slice(0, 10)}`;
      priceMap.set(key, { close: row.close.toNumber(), currency: row.currency });
    }
  }

  // For any tickers without price data in range, fetch from yahoo-finance2
  // (fills in historical gaps not yet in PriceCache)
  // ... [fetch and backfill logic — see Pattern 3]

  const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
  const points: ChartPoint[] = [];

  for (const day of days) {
    const dateStr = day.toISOString().slice(0, 10);
    const txnsUpToDay = transactions.filter(t => startOfDay(t.date) <= day);
    const holdingsAtDay = computeHoldings(txnsUpToDay);

    // Compute invested capital at this day
    let investedCapital = new Prisma.Decimal(0);
    for (const txn of txnsUpToDay) {
      if (txn.type === "BUY") {
        const qty = txn.quantity ?? new Prisma.Decimal(0);
        // Cost basis in depot currency, applying stored fxRate
        const cost = qty.times(txn.price).plus(txn.fees).times(txn.fxRate);
        investedCapital = investedCapital.plus(cost);
      } else if (txn.type === "SELL") {
        const qty = txn.quantity ?? new Prisma.Decimal(0);
        const proceeds = qty.times(txn.price).minus(txn.fees).times(txn.fxRate);
        investedCapital = investedCapital.minus(proceeds);
      }
    }

    // Compute market value at this day
    let marketValue = new Prisma.Decimal(0);
    let allPricesAvailable = holdingsAtDay.size > 0;
    for (const [ticker, holding] of holdingsAtDay) {
      const priceEntry = priceMap.get(`${ticker}:${dateStr}`);
      if (!priceEntry) {
        allPricesAvailable = false;
        continue; // skip — price not available for this day
      }
      // TODO: FX conversion if priceEntry.currency !== depotCurrency
      const value = holding.quantity.times(priceEntry.close);
      marketValue = marketValue.plus(value);
    }

    // Only emit point if we have price data for at least one holding
    // (or no holdings = cash-only day)
    if (holdingsAtDay.size === 0 || allPricesAvailable) {
      points.push({
        date: day,
        investedCapital: investedCapital.toNumber(),
        marketValue: marketValue.toNumber(),
      });
    }
    // else: gap day — skip silently
  }

  return points;
}
```

### Pattern 3: Historical Price Backfill via yahoo-finance2

**What:** For historical data not in PriceCache, call `yf.historical()` once per ticker for the full range, then store results in PriceCache for future use.

```typescript
// Source: yahoo-finance2 historical.d.ts (verified in node_modules)
import YahooFinance from "yahoo-finance2";
const yf = new YahooFinance();

const history = await yf.historical(ticker, {
  period1: rangeStart.toISOString().slice(0, 10),
  period2: rangeEnd.toISOString().slice(0, 10),
  interval: "1d",
});
// history: Array<{ date: Date, open: number, high: number, low: number, close: number, volume: number }>
// Then upsert into PriceCache for future queries
```

**Important:** Call `yf.historical()` only for tickers where PriceCache is missing data for the requested range. This avoids redundant API calls on repeated page loads.

### Pattern 4: Recharts ComposedChart for Area+Line+Brush

```typescript
// "use client"
// Source: recharts 2.15.4 (verified in node_modules)
import {
  ComposedChart, Area, Line, Brush,
  CartesianGrid, XAxis, YAxis, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from "recharts";

// data shape from API: { date: string, investedCapital: number, marketValue: number }

<ResponsiveContainer width="100%" height={350}>
  <ComposedChart data={data}>
    <defs>
      <linearGradient id="investedGradient" x1="0" y1="0" x2="0" y2="1">
        <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={0.3} />
        <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={0.05} />
      </linearGradient>
    </defs>
    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
    <XAxis dataKey="date" tickFormatter={(d) => format(new Date(d), "MMM yy")} />
    <YAxis />
    <Tooltip content={<CustomTooltip />} />
    <Area
      type="monotone"
      dataKey="investedCapital"
      stroke="var(--chart-2)"
      fill="url(#investedGradient)"
      strokeWidth={1}
      dot={false}
    />
    <Line
      type="monotone"
      dataKey="marketValue"
      stroke="var(--chart-1)"
      strokeWidth={2}
      dot={false}
    />
    <Brush dataKey="date" height={25} />
  </ComposedChart>
</ResponsiveContainer>
```

**Color-coded gap fill (green/red between series):** Recharts does not support gradient fill between two series natively. The standard approach is to compute a third derived series (`gainLoss = marketValue - investedCapital`) and render it as a separate Area with conditional color, or use two overlapping Areas with `fillOpacity` referencing the sign. For this phase, the simpler approach is: if `marketValue >= investedCapital` overall in the visible range, use a green tint; if below, red. A per-point gradient is possible but complex — recommend keeping it simple for v1 (single color gap fill based on current range sign, or just two differently-colored areas).

### Pattern 5: KPI Score Cards

```typescript
interface KpiCard {
  label: string;
  value: string;
  isPositive?: boolean | null; // null = neutral (no color)
}

const cards: KpiCard[] = [
  { label: "Total Return", value: `${totalReturnPct.toFixed(2)}%`, isPositive: totalReturn >= 0 },
  { label: "CAGR", value: `${cagr.toFixed(2)}%`, isPositive: cagr >= 0 },
  { label: "Total Invested", value: formatCurrency(investedCapital, currency), isPositive: null },
  { label: "Market Value", value: formatCurrency(marketValue, currency), isPositive: null },
  { label: "Gain / Loss", value: formatCurrency(gainLoss, currency), isPositive: gainLoss >= 0 },
];

// CAGR formula:
const years = daysBetween(firstDate, lastDate) / 365.25;
const cagr = years > 0
  ? (Math.pow(marketValue / investedCapital, 1 / years) - 1) * 100
  : 0;
```

KPIs recompute from the filtered `chartData` array (the currently visible range). The component receives `chartData` and derives KPIs in-component — no additional API call needed.

### Anti-Patterns to Avoid

- **Float arithmetic for invested capital:** Always use `Prisma.Decimal` for money accumulation. Only convert to `number` at the final serialization step.
- **Calling `computeHoldings` per-day naively:** Re-filtering and re-computing holdings for each of potentially 1000+ days in a loop is O(n²). Instead, replay transactions incrementally — maintain a running state as you iterate through days.
- **Fetching yahoo historical data per-ticker sequentially:** Use `Promise.all` across tickers, but respect rate limits (yahoo is lenient for historical batch, more so than live quotes).
- **Rendering chart on SSR:** recharts uses `window` and SVG measurement — it must be in a `"use client"` component. Wrap in a skeleton on initial load.
- **Emitting points for days with partial price data:** If a holding has no price for a given day, skip the entire day rather than computing partial market value — this avoids misleading dips in the chart.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Date range iteration | Custom loop | `date-fns eachDayOfInterval` | Handles DST, month boundaries correctly |
| Chart tooltip | Custom HTML tooltip | `ChartTooltip` from shadcn chart + custom `content` prop | Consistent styling, keyboard accessible |
| Holdings replay at point in time | Re-writing computeHoldings | Re-use existing `computeHoldings()` from `src/lib/holdings.ts` | Battle-tested, covers WACB edge cases |
| Brush for range selection | Custom range slider | `recharts Brush` component | Built-in, works with ComposedChart data domain |

**Key insight:** The hardest part of this phase is the incremental holdings replay algorithm, not the chart. The existing `computeHoldings` function handles this correctly — use it as the computation primitive, but optimize the outer loop to avoid re-computing from scratch for every day (see Pattern 2 note on incremental replay).

---

## Common Pitfalls

### Pitfall 1: Per-Day computeHoldings is O(n²)
**What goes wrong:** Calling `computeHoldings(transactions.filter(t => t.date <= day))` for each of 1000 days with 500 transactions = 500,000 operations.
**Why it happens:** The naive algorithm re-filters and re-replays all transactions for each day.
**How to avoid:** Implement an **incremental replay**: iterate through days in order, advance a transaction pointer as dates pass, update a mutable holdings state in-place. Or pre-compute a timeline in a single pass by processing transactions in order and emitting snapshots at each transaction date + all days between.
**Warning signs:** Slow API response (>3s) for depots with >100 transactions over >1 year.

### Pitfall 2: Missing PriceCache Days for Historical Range
**What goes wrong:** PriceCache only has rows for dates the nightly job has already run. For historical periods (before the app was installed), there are no PriceCache rows.
**Why it happens:** PriceCache is populated by the nightly stock refresh job, which only runs going forward.
**How to avoid:** Always check for gaps in PriceCache for the requested date range and backfill via `yf.historical()` for any missing ticker-date combinations. Store the fetched historical data in PriceCache for future requests.
**Warning signs:** Chart shows data only from the first nightly run date, not from the first transaction date.

### Pitfall 3: Multi-Currency FX Conversion
**What goes wrong:** A depot denominated in EUR holds AAPL (USD) and ALV.DE (EUR). Computing market value requires converting USD prices to EUR.
**Why it happens:** `PriceCache.currency` is the price's native currency; `Depot.currency` is the depot's base currency. They may differ.
**How to avoid:** For each holding's price, check if `priceEntry.currency !== depotCurrency`. If they differ, look up the FX rate. The `Transaction.fxRate` field stores the FX rate at transaction time — use it for invested capital computation. For current prices, fetch the current FX rate from yahoo (e.g., `EURUSD=X` ticker). The STATE.md flags this as a known open question: "FX rate fetching for multi-currency snapshot conversion not yet implemented; verify getCachedQuote works for EURUSD=X style tickers."
**Warning signs:** Market value appears grossly inflated or deflated for cross-currency holdings.
**Recommended approach for v1:** Use `Transaction.fxRate` for invested capital (already stored). For market value, use `getCachedQuote("EURUSD=X")` or similar to get today's rate. If FX rate unavailable, treat as 1:1 and note in UI (acceptable for v1 given the research flag in STATE.md).

### Pitfall 4: PERF-02 Placeholder Condition
**What goes wrong:** PERF-02 originally said "no snapshot data yet." With the pivot to on-demand computation, the placeholder condition changes.
**Why it happens:** The requirement was written for a snapshot-based approach that was superseded.
**How to avoid:** Show the placeholder when `transactions.length === 0` (no transactions at all = no history to compute). If transactions exist but `chartData.length === 0` (all prices missing), show a different message: "Price history unavailable for your holdings."

### Pitfall 5: Recharts SSR / Window Access
**What goes wrong:** `ResponsiveContainer` calls `getBoundingClientRect()` — fails during SSR.
**Why it happens:** Next.js renders server-side first; recharts is a client-only library.
**How to avoid:** Mark the chart component `"use client"`. Wrap with a loading skeleton that displays during SSR/hydration. Use `dynamic(() => import(...), { ssr: false })` only if SSR errors occur despite `"use client"` (unlikely with Next.js 16 + React 19 but worth knowing).

### Pitfall 6: shadcn chart.tsx + recharts v2 vs v3
**What goes wrong:** STATE.md flags "shadcn chart.tsx recharts v3 compatibility (PR #8486 open as of 2026-02-25)."
**Why it happens:** shadcn chart is designed for recharts v2. If `npx shadcn@latest add chart` installs recharts v3 as a peer, there may be API breakage.
**Current status:** Recharts 2.15.4 is installed. The shadcn docs (checked 2026-02-27) say they're working on v3 upgrade but it's not released yet. The current `shadcn@latest add chart` should install a v2-compatible chart.tsx.
**How to avoid:** After running `npx shadcn@latest add chart`, verify that recharts in package.json stays at `^2.x`. If it pins v3, the chart.tsx may need patching — check the StateMap flag and apply any inline patch as noted.

---

## Code Examples

Verified patterns from official sources:

### yahoo-finance2 historical() call
```typescript
// Source: node_modules/yahoo-finance2/esm/src/modules/historical.d.ts (verified)
import YahooFinance from "yahoo-finance2";
const yf = new YahooFinance();

const history = await yf.historical("AAPL", {
  period1: "2024-01-01",
  period2: "2025-01-01",
  interval: "1d",           // "1d" | "1wk" | "1mo"
  events: "history",        // default — returns OHLCV
});
// Returns: Array<{ date: Date, open: number, high: number, low: number, close: number, adjClose?: number, volume: number }>
```

### Recharts ComposedChart with Brush (verified components exist in 2.15.4)
```typescript
// Source: node_modules/recharts (verified: ComposedChart, Area, Line, Brush all exported)
import {
  ComposedChart, Area, Line, Brush,
  CartesianGrid, XAxis, YAxis, Tooltip,
  ResponsiveContainer,
} from "recharts";

// Brush component props:
// dataKey: string — key in data used for brush range
// height: number — height in px (typically 25-30)
// startIndex?: number — initial visible start
// endIndex?: number — initial visible end
```

### CAGR computation
```typescript
// Standard finance formula — no library needed
function computeCagr(
  startValue: number,
  endValue: number,
  days: number,
): number | null {
  if (startValue <= 0 || days <= 0) return null;
  const years = days / 365.25;
  return (Math.pow(endValue / startValue, 1 / years) - 1) * 100;
}
```

### Prisma batch price lookup (verified schema)
```typescript
// Source: prisma/schema.prisma PriceCache model (verified @@id([ticker, date]))
const rows = await prisma.priceCache.findMany({
  where: {
    ticker: { in: ["AAPL", "ALV.DE"] },
    date: { gte: new Date("2024-01-01"), lte: new Date("2025-01-01") },
  },
  select: { ticker: true, date: true, close: true, currency: true },
  orderBy: [{ ticker: "asc" }, { date: "asc" }],
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Snapshot-based chart (nightly job writes DepotSnapshot) | On-demand computation from transactions + PriceCache | User decision in Phase 7 discuss | DepotSnapshot table exists in schema but is NOT USED in this phase |
| recharts v2 only in shadcn chart | shadcn working on v3 upgrade (not released yet) | Feb 2026 | Use recharts 2.15.4 — already installed, confirmed compatible |

**Deprecated/outdated:**
- DepotSnapshot-based chart (CONTEXT.md pivot): The original Phase 7 description mentioned snapshots. The user explicitly rejected this in the discuss-phase session. Do not write snapshot data in this phase.

---

## Open Questions

1. **Multi-currency FX for market value computation**
   - What we know: `Transaction.fxRate` stores the rate at buy/sell time. `getCachedQuote("EURUSD=X")` *may* work for live FX but hasn't been tested. STATE.md explicitly flags this.
   - What's unclear: Whether yahoo-finance2 historical API returns FX pair history via `yf.historical("EURUSD=X", ...)` — this would enable proper historical FX conversion.
   - Recommendation: For v1, use `getCachedQuote("EURUSD=X")` for today's FX rate and apply it uniformly to all historical market values (approximation). Flag it in the UI with `*` and a tooltip "Market values converted at today's FX rate." This is acceptable for a value investor — order of magnitude is what matters.

2. **Performance of the per-day computation loop**
   - What we know: For a depot with 3 years of history and 10 tickers, that's ~1095 days × 10 holdings = ~10,950 operations. With incremental replay, this is fast. With naive computeHoldings per-day, it's 1095 × N_transactions which could be slow.
   - Recommendation: Implement incremental replay in `computePerformanceTimeline` — single pass through transactions building running state, emitting day snapshots only at each new transaction date and interpolating between.

3. **Gap handling for sparse data**
   - What we know: Early data (pre-nightly-job) won't be in PriceCache and must come from yahoo-finance2 historical.
   - What's unclear: Yahoo may throttle or fail for non-US tickers over very long date ranges.
   - Recommendation: Wrap `yf.historical()` calls in try/catch (like existing provider pattern). If historical data unavailable for a ticker, emit points only for days where ALL other tickers have data, or omit the ticker from market value.

---

## Sources

### Primary (HIGH confidence)
- `node_modules/yahoo-finance2/esm/src/modules/historical.d.ts` — verified `yf.historical()` API signature, return types, interval options
- `node_modules/recharts/package.json` + exports — verified version 2.15.4, verified ComposedChart/Area/Line/Brush/Brush all exported
- `prisma/schema.prisma` — verified DepotSnapshot exists but data strategy is on-demand; PriceCache has @@id([ticker, date])
- `src/lib/holdings.ts` — verified `computeHoldings(TxnInput[])` API and WACB rules
- `src/jobs/refresh-stock-cache.ts` + `src/instrumentation.ts` — verified croner + instrumentation pattern for background jobs
- `src/app/(app)/depots/[id]/page.tsx` — verified RSC → client component boundary pattern
- `src/app/(app)/dcf/[ticker]/page.tsx` — verified RSC data fetch + DcfCalculator client component pattern

### Secondary (MEDIUM confidence)
- `https://ui.shadcn.com/docs/components/chart` (fetched 2026-02-27) — confirmed shadcn chart wraps recharts v2, v3 upgrade in progress but not released; `npx shadcn@latest add chart` installs chart.tsx

### Tertiary (LOW confidence)
- STATE.md flags: "verify getCachedQuote works for EURUSD=X style tickers" — not yet tested in codebase; treat as unverified

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — recharts 2.15.4 verified in node_modules; yahoo-finance2 historical API verified in .d.ts; date-fns installed; shadcn chart documented
- Architecture: HIGH — RSC + client component pattern verified from DCF page; Prisma query patterns verified from existing code
- Pitfalls: HIGH (O(n²) computation, SSR issue, missing historical prices) / MEDIUM (FX conversion — known gap flagged in STATE.md)
- CAGR formula: HIGH — standard finance formula, no library dependency

**Research date:** 2026-02-27
**Valid until:** 2026-03-27 (recharts v3 situation may change; check shadcn release notes if > 30 days)
