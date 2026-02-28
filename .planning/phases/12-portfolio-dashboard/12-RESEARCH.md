# Phase 12: Portfolio Dashboard - Research

**Researched:** 2026-02-28
**Domain:** Next.js RSC data aggregation, recharts PieChart, existing component reuse
**Confidence:** HIGH

## Summary

Phase 12 adds portfolio-level aggregation, an allocation chart, and per-depot market value sparklines to the existing dashboard page. All building blocks are already in the codebase: `computePerformanceTimeline()` produces `ChartPoint[]` per depot, `DepotKpiCards` renders metric cards from that data, and `PriceSparkline` renders sparklines using recharts. The allocation chart uses recharts `PieChart + Pie` (already installed, version 2.15.4) in a donut configuration.

The dashboard page is a Next.js 16 RSC with direct Prisma access and the owned-only filter (`ownerId: session.user.id`) already in place. The main work is: (1) calling `computePerformanceTimeline()` for each owned depot in parallel to get their latest `marketValue`, (2) aggregating those values by currency group, (3) rendering a portfolio KPI cards component, (4) rendering a donut chart per currency group, and (5) extending `DepotCard` to show `marketValue`, `P&L%`, and a market value sparkline.

**Primary recommendation:** Extend the RSC dashboard page — fetch all depot transaction data server-side, run `computePerformanceTimeline()` in parallel (one call per depot with a 30-day window), extract last ChartPoint for KPIs and sparklines, aggregate by currency, render with new portfolio-level components.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Portfolio summary section
- KPI cards row at the top of the dashboard (same pattern as depot page DepotKpiCards)
- Show three metrics: Total market value, Total P&L (absolute in currency), Total P&L %
- P&L is calculated relative to total invested capital across all owned depots
- Skeleton placeholders while data is loading; empty state if user has no depots
- When user has depots in multiple currencies, show a separate KPI cards row per currency group (e.g., "EUR Portfolio" row + "USD Portfolio" row)

#### Multi-currency handling
- Each depot has a single base currency; stocks denominated in foreign currencies are converted to the depot's base currency using the `fxRate` stored on each transaction
- Dashboard aggregates totals only within the same currency — EUR depots sum together, USD depots sum together; no cross-currency aggregation
- Grand total is never shown across currencies — separate rows per currency group only

#### Allocation chart
- Labels show: depot name + percentage (e.g., "Main Depot 62%")
- Percentage is share of total market value within the same currency group
- For multi-currency portfolios: one chart per currency group (EUR depots allocation + USD depots allocation shown separately)

#### Depot card upgrades
- Add to each depot card: current market value, P&L %, and 30-day market value sparkline
- Sparkline positioned at the bottom of the card, full width
- Sparkline style matches PriceSparkline: green if trend up, red if trend down, no axes
- Empty depot cards (no transactions): show "—" dash for market value and P&L %; hide sparkline area

### Claude's Discretion
- Donut vs horizontal bar chart choice
- Exact layout arrangement of the summary, chart, and depot card grid sections
- Whether allocation chart and KPI section appear side-by-side or stacked on desktop
- Dashboard page data fetching strategy (RSC vs client-side)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DASH-01 | Dashboard shows total portfolio value and total P&L (absolute + %) across all owned depots | `computePerformanceTimeline()` returns `ChartPoint[]` with `investedCapital` + `marketValue`; aggregate last point across depots by currency |
| DASH-02 | Dashboard shows allocation chart (donut or bar) showing % per depot | recharts `PieChart` + `Pie` available in v2.15.4; donut via `innerRadius` prop |
| DASH-03 | Each depot card on dashboard shows 30-day market value sparkline | `computePerformanceTimeline()` with 30-day window produces `ChartPoint[]`; adapt `PriceSparkline` or create sibling `MarketValueSparkline` using `dataKey="marketValue"` |
| DASH-04 | Multi-currency portfolios display separate totals per currency (no FX conversion) | Group depots by `depot.currency`; aggregate within group only; render separate KPI row + allocation chart per group |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.1.6 | RSC page, server data fetching | Already in use |
| Prisma | (project) | DB queries for transactions | Already in use |
| recharts | 2.15.4 | PieChart/Pie for donut allocation chart | Already installed; PieChart + Pie exported from package |
| date-fns | (project) | Date arithmetic for 30-day window | Already in use in performance.ts |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@/lib/performance` | local | `computePerformanceTimeline()` | Per-depot timeline computation |
| `@/components/depot-kpi-cards` | local | KPI card layout | Reuse pattern for portfolio KPI cards |
| `@/components/price-sparkline` | local | Sparkline renderer | Adapt for market value sparkline |
| `@/components/depot-card` | local | Depot card layout | Extend with new props |
| `@/components/ui/skeleton` | local | Loading state | Skeleton placeholders |
| Prisma.Decimal | generated | Decimal arithmetic | Decimal cannot cross RSC boundary — call `.toNumber()` before passing to client |

### Installation
No new packages needed. All required libraries are already installed.

## Architecture Patterns

### Recommended Structure

New files for this phase:
```
src/components/
  portfolio-kpi-cards.tsx       # Portfolio-level KPI cards (new)
  portfolio-allocation-chart.tsx # Donut chart per currency group (new — "use client")
  market-value-sparkline.tsx     # Market value sparkline variant (new — "use client")
```

Modified files:
```
src/app/(app)/dashboard/page.tsx  # RSC: fetch + aggregate + render
src/components/depot-card.tsx     # Add marketValue, pnlPct, sparklineData props
```

### Pattern 1: RSC Parallel Data Fetching

The dashboard RSC page runs `computePerformanceTimeline()` for all depots in parallel using `Promise.all`:

```typescript
// In dashboard/page.tsx (RSC)
const thirtyDaysAgo = new Date();
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

// Fetch all depot transactions in parallel, then compute timelines
const depotTransactions = await Promise.all(
  myDepots.map(async (depot) => {
    const txns = await prisma.transaction.findMany({
      where: { depotId: depot.id },
      orderBy: { date: 'asc' },
      select: { ticker: true, type: true, date: true, quantity: true, price: true, fees: true, fxRate: true },
    });
    return { depot, txns };
  })
);

// Compute timelines in parallel (computePerformanceTimeline hits PriceCache)
const depotTimelines = await Promise.all(
  depotTransactions.map(async ({ depot, txns }) => {
    const chartPoints = await computePerformanceTimeline(txns, depot.currency, thirtyDaysAgo);
    return { depot, chartPoints };
  })
);
```

**Note:** `computePerformanceTimeline()` fetches from PriceCache and may hit Yahoo Finance for backfill. Running in parallel is safe (each depot is independent), but may result in multiple Yahoo fetches. Acceptable for dashboard load.

### Pattern 2: Currency Group Aggregation

Group depots by `depot.currency`, then compute aggregate KPIs per group:

```typescript
interface DepotSummary {
  depot: { id: string; name: string; currency: string };
  chartPoints: ChartPoint[];
  lastPoint: ChartPoint | null;
}

// Group by currency
const byCurrency = new Map<string, DepotSummary[]>();
for (const { depot, chartPoints } of depotTimelines) {
  const last = chartPoints.length > 0 ? chartPoints[chartPoints.length - 1] : null;
  const group = byCurrency.get(depot.currency) ?? [];
  group.push({ depot, chartPoints, lastPoint: last });
  byCurrency.set(depot.currency, group);
}

// Aggregate per currency group
for (const [currency, summaries] of byCurrency) {
  const totalMarketValue = summaries.reduce((s, d) => s + (d.lastPoint?.marketValue ?? 0), 0);
  const totalInvested = summaries.reduce((s, d) => s + (d.lastPoint?.investedCapital ?? 0), 0);
  const pnl = totalMarketValue - totalInvested;
  const pnlPct = totalInvested > 0 ? (pnl / totalInvested) * 100 : 0;

  // Allocation: each depot's share of totalMarketValue within currency group
  const allocations = summaries.map(d => ({
    name: d.depot.name,
    value: d.lastPoint?.marketValue ?? 0,
    percentage: totalMarketValue > 0 ? ((d.lastPoint?.marketValue ?? 0) / totalMarketValue) * 100 : 0,
  }));
}
```

### Pattern 3: Portfolio KPI Cards Component

Model after `DepotKpiCards` but accept pre-aggregated numbers (not raw ChartPoint[]):

```typescript
// portfolio-kpi-cards.tsx — can be RSC (no interactivity needed)
interface PortfolioKpiCardsProps {
  currency: string;
  totalMarketValue: number;
  totalInvested: number;
  pnl: number;
  pnlPct: number;
}

export function PortfolioKpiCards({ currency, totalMarketValue, totalInvested, pnl, pnlPct }: PortfolioKpiCardsProps) {
  // Render 3 cards: Total Market Value, Total P&L (absolute), Total P&L %
  // Use same Card + text-2xl font-bold tabular-nums pattern as DepotKpiCards
}
```

### Pattern 4: Donut Allocation Chart

```typescript
// portfolio-allocation-chart.tsx — "use client" required for recharts
"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

interface AllocationEntry {
  name: string;   // depot name
  value: number;  // market value
}

export function PortfolioAllocationChart({ data }: { data: AllocationEntry[] }) {
  // innerRadius={60} outerRadius={100} makes it a donut
  return (
    <ResponsiveContainer width="100%" height={250}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip formatter={(value: number) => value.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} />
      </PieChart>
    </ResponsiveContainer>
  );
}
```

### Pattern 5: Market Value Sparkline

Create a sibling to `PriceSparkline` that accepts `ChartPoint[]` and uses `dataKey="marketValue"`:

```typescript
// market-value-sparkline.tsx — "use client"
"use client";

import { LineChart, Line, ResponsiveContainer } from "recharts";
import type { ChartPoint } from "@/lib/performance";

interface MarketValueSparklineProps {
  data: ChartPoint[];  // 30-day window, chronological
}

export function MarketValueSparkline({ data }: MarketValueSparklineProps) {
  if (data.length === 0) return null;
  const first = data[0].marketValue;
  const last = data[data.length - 1].marketValue;
  const isUp = last >= first;
  const strokeColor = isUp ? "rgb(34, 197, 94)" : "rgb(239, 68, 68)";

  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={data}>
        <Line type="monotone" dataKey="marketValue" stroke={strokeColor} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
```

### Pattern 6: Extending DepotCard

Add optional props so the card can display market value + P&L% + sparkline:

```typescript
interface DepotCardProps {
  // existing props ...
  marketValue?: number | null;   // serialized number from RSC
  pnlPct?: number | null;
  sparklineData?: ChartPoint[];  // 30-day window
}

// In card body: conditionally render new section below existing content
// If no transactions (sparklineData empty + marketValue null): show "—" for both, hide sparkline area
```

### Anti-Patterns to Avoid
- **Prisma Decimal crossing RSC boundary:** Always call `.toNumber()` or `.toFixed()` before passing to client components
- **Calling `computePerformanceTimeline()` sequentially:** Use `Promise.all` for parallel depot processing
- **Cross-currency aggregation:** Never sum EUR + USD totals together; enforce per-currency grouping
- **Using the OR query pattern for dashboard:** `ownerId: session.user.id` only — the OR clause (for shared depot access) must NOT appear on the dashboard total aggregation

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Donut chart | Custom SVG arc math | recharts `PieChart + Pie` with `innerRadius` | recharts handles arc math, labels, legend, tooltip |
| Market value timeline | Custom Yahoo fetch | `computePerformanceTimeline()` | Already handles PriceCache, backfill, incremental replay |
| KPI card layout | New Card structure | Extend/replicate `DepotKpiCards` pattern | Consistent with existing depot page |
| Currency formatting | Custom format string | `Intl.NumberFormat("de-DE", { style: "currency" })` | Already used in `DepotKpiCards` |

## Common Pitfalls

### Pitfall 1: Decimal Cannot Cross RSC Boundary
**What goes wrong:** Passing `Prisma.Decimal` objects from RSC to Client components throws a serialization error.
**Why it happens:** Next.js RSC serializes props to JSON; Decimal objects are not plain JSON.
**How to avoid:** Call `.toNumber()` or `.toFixed(2)` on all Decimal values before passing as props. Pattern already established in depot page RSC.
**Warning signs:** Runtime error "Objects are not valid as a React child" or serialization error at RSC boundary.

### Pitfall 2: ownerId Filter vs OR Clause
**What goes wrong:** Using the OR clause (for shared depot access on the depot detail page) on the dashboard aggregation query causes shared depots belonging to others to inflate portfolio totals.
**How to avoid:** Dashboard RSC uses `where: { ownerId: session.user.id }` only — no OR clause. This is already the case in the current dashboard page.
**Critical:** Do NOT copy the OR clause from the depot detail page.

### Pitfall 3: computePerformanceTimeline Returns Empty Array for Empty Depots
**What goes wrong:** A depot with no BUY/SELL transactions (only CASH_IN) returns `[]` from `computePerformanceTimeline()` (early return at line 44: `if (transactions.length === 0) return []` and at line 61: `if (allTickers.length === 0) return []`).
**How to avoid:** Handle `chartPoints.length === 0` case explicitly — show "—" for market value, hide sparkline. This matches the CONTEXT.md decision for empty depot cards.

### Pitfall 4: Performance — N+1 Transaction Queries
**What goes wrong:** Fetching transactions inside a loop (one query per depot) vs. batching.
**How to avoid:** Fetch all depot IDs first, then use `Promise.all` for parallel queries. Alternative: single query `prisma.transaction.findMany({ where: { depotId: { in: depotIds } } })` and group in memory.
**Note:** For typical users with 2-5 depots, parallel individual queries are fine and simpler.

### Pitfall 5: Recharts PieChart Label Overflow on Small Screens
**What goes wrong:** Recharts Pie labels render outside the container on narrow screens or with many depots, causing text to be cut off.
**How to avoid:** Use `labelLine={false}` and a `Legend` component below the chart instead of inline labels, OR use a custom `label` function that shows only percentage (not depot name) inside the donut, placing the depot name in a Legend.
**Recommendation:** For 2-5 depot use case, external labels with percentage are fine. Test at 320px width.

### Pitfall 6: PieChart "use client" Requirement
**What goes wrong:** Importing recharts components in a Server Component causes a hydration error because recharts uses browser APIs.
**How to avoid:** All recharts components (`PortfolioAllocationChart`, `MarketValueSparkline`) must be marked `"use client"`. The RSC dashboard page passes serialized data as props to these client components.

## Code Examples

### PieChart Donut Pattern (recharts 2.15.4)
```typescript
// Source: recharts documentation — Pie chart with innerRadius creates donut
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

<ResponsiveContainer width="100%" height={250}>
  <PieChart>
    <Pie
      data={[{ name: "A", value: 400 }, { name: "B", value: 300 }]}
      dataKey="value"
      cx="50%"
      cy="50%"
      innerRadius={60}    // non-zero innerRadius = donut
      outerRadius={100}
      paddingAngle={2}
    >
      {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
    </Pie>
    <Tooltip />
  </PieChart>
</ResponsiveContainer>
```

### computePerformanceTimeline Call Pattern
```typescript
// Source: src/lib/performance.ts — existing function signature
const thirtyDaysAgo = new Date();
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

// Returns ChartPoint[] = { date, investedCapital, marketValue }[]
// Empty array if depot has no BUY/SELL transactions
const chartPoints = await computePerformanceTimeline(
  transactions,    // sorted ASC by date
  depot.currency,  // depot base currency
  thirtyDaysAgo,   // from date
  undefined,       // to = now
);
```

### RSC Decimal Serialization Pattern
```typescript
// Source: depot page RSC — established pattern for Decimal crossing boundary
// WRONG:
const data = { value: someDecimal }; // Decimal cannot cross RSC boundary

// CORRECT:
const data = { value: someDecimal.toNumber() }; // plain number — serializable
// or for display strings:
const data = { value: someDecimal.toFixed(2) }; // string — serializable
```

## State of the Art

| Old Approach | Current Approach | Notes |
|--------------|------------------|-------|
| Client-side data fetching with useEffect | RSC direct Prisma access | Next.js 16 RSC — already established in this codebase |
| Manual SVG charts | recharts | Already in use for performance chart |

## Open Questions

1. **PriceCache coverage for 30-day sparklines**
   - What we know: `computePerformanceTimeline()` auto-backfills from Yahoo if coverage < 50%. The depot detail page already fetches 30-day `priceCache` rows for sparklines.
   - What's unclear: For the market value sparkline, we're running the full timeline computation (which handles backfill) rather than the simple priceCache batch query. This is heavier but more accurate.
   - Recommendation: Use `computePerformanceTimeline()` for market value sparklines since it correctly handles multi-ticker holdings and invested capital tracking. Accept the slight extra computation cost.

2. **Label placement on donut chart**
   - What we know: recharts Pie `label` prop supports inline or custom render function. External labels can overflow.
   - Recommendation: Use `Legend` below the chart for depot names, with `label={({ percent }) => \`${(percent*100).toFixed(0)}%\`}` inside the donut slices. Avoids overflow on narrow screens.

## Sources

### Primary (HIGH confidence)
- Source code: `src/lib/performance.ts` — `computePerformanceTimeline()` signature, return type, empty array conditions
- Source code: `src/components/depot-kpi-cards.tsx` — KPI card pattern, formatting helpers
- Source code: `src/components/price-sparkline.tsx` — Sparkline component pattern
- Source code: `src/app/(app)/dashboard/page.tsx` — Existing RSC, ownerId filter
- Source code: `src/app/(app)/depots/[id]/page.tsx` — Full RSC pattern, Decimal serialization
- Source code: `prisma/schema.prisma` — Depot model, `currency` field
- recharts types: `node_modules/recharts/types/index.d.ts` — `PieChart`, `Pie` confirmed exported

### Secondary (MEDIUM confidence)
- recharts 2.x documentation — PieChart donut pattern via `innerRadius` prop

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries confirmed in node_modules and source code
- Architecture: HIGH — patterns derived directly from existing codebase patterns
- Pitfalls: HIGH — derived from reading actual code (Decimal boundary, ownerId filter)
- recharts PieChart: HIGH — exports confirmed in package types

**Research date:** 2026-02-28
**Valid until:** 2026-03-30 (stable libraries, no fast-moving targets)
