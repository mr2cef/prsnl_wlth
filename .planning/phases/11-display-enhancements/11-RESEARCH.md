# Phase 11: Display Enhancements - Research

**Researched:** 2026-02-28
**Domain:** Recharts sparklines, DCF sensitivity table, tabular-nums formatting, RSC data fetching
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Sensitivity table — cell content**
- Each cell shows **both**: intrinsic value (e.g. €142.50) and margin of safety % below it (e.g. +18%)
- Two-line cell: intrinsic value on top, margin of safety on bottom in smaller muted text

**Sensitivity table — color coding**
- Green if intrinsic value > current price (stock is undervalued at this scenario)
- Red if intrinsic value ≤ current price (stock is overvalued at this scenario)
- Simple binary threshold — the current market price is the dividing line

**Sensitivity table — axis ranges**
- Centered on user's saved discount rate and terminal growth rate values, ±2 steps at 1% per step
- Discount rate axis: saved ±2% (e.g. if saved = 10%: shows 8%, 9%, 10%, 11%, 12%)
- Growth rate axis: saved ±2% (e.g. if saved = 3%: shows 1%, 2%, 3%, 4%, 5%)
- If user has no saved values, use sensible defaults (discount: 8–12%, growth: 1–5%)
- Layout: discount rate as columns, terminal growth rate as rows (or vice versa — Claude's discretion)

**Sparkline empty state**
- When a ticker has no 30-day price history in PriceCache: show a grey dash (—)
- Consistent with the existing N/A/dash pattern used throughout the app for missing data

**Sensitivity table empty state**
- Hide the table entirely if required DCF inputs are missing (null FCF or key fields)
- Show a brief note: "Sensitivity table requires FCF data." — no broken cells

**DCF calculator number formatting**
- Apply `tabular-nums` (font-variant-numeric: tabular-nums) to all numeric values in the DCF calculator
- Add thousand separators to large numbers (FCF, shares outstanding, computed intrinsic value)

### Claude's Discretion
- Sparkline column width and exact visual styling (line vs thin area, stroke width)
- Whether sparkline column appears on mobile or is hidden at narrow viewports (table already has many columns)
- Exact placement of sparkline column within the holdings and watchlist tables
- Step size fallback behavior if ±2 steps would produce negative growth rates (clamp to 0%)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DISP-01 | Holdings table rows show 30-day price sparkline per ticker | Recharts `LineChart` in no-axes mode inside a fixed-width `TableCell`; data from PriceCache batch query in the depot RSC page |
| DISP-02 | Watchlist table rows show 30-day price sparkline per ticker | Same sparkline component; data fetched in watchlist RSC page alongside fundamentals |
| DISP-03 | DCF page shows 5x5 sensitivity table (discount rate × terminal growth rate matrix) | Pure computation using existing `computeDcf()` — 25 cells, no new API; lives inside `DcfCalculator` client component |
</phase_requirements>

---

## Summary

Phase 11 is a pure display-layer phase — no new schema, no new API routes, no new external calls. All three features draw on data already available: PriceCache for 30-day price histories, `computeDcf()` for sensitivity matrix values, and Recharts for chart rendering. The codebase already imports Recharts v2.15.4 and uses it in `DepotPerformanceChart`, providing a clear rendering pattern to follow.

The sparkline implementation has one meaningful architectural decision: whether to batch-fetch sparkline data at the RSC level (alongside existing holdings/watchlist queries) or to fetch it client-side per-row. Batch RSC fetch is the correct approach — it follows the established pattern from the depot page, avoids N round-trips, and the data is available in PriceCache. The sparkline component itself is a tiny `<LineChart>` with no axes/tooltip/legend — just a colored trend line in a compact cell.

The DCF sensitivity table lives entirely inside `DcfCalculator` (client component) because it already holds `discountRate`, `terminalGrowthRate`, `currentPrice`, and can call `computeDcf()` directly. No prop threading or server calls needed. The 5×5 = 25 cell computations are synchronous and sub-millisecond.

**Primary recommendation:** Batch-fetch sparkline price series in RSC pages alongside existing queries; render with a stripped-down Recharts `LineChart`; compute sensitivity table inline in `DcfCalculator` using the existing `computeDcf()` pure function.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| recharts | 2.15.4 | Sparkline chart rendering | Already installed; used in `DepotPerformanceChart`; proven pattern in codebase |
| @prisma/client (via prisma) | existing | PriceCache query for 30-day history | Already the ORM; PriceCache schema is `{ticker, date, close, currency}` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| date-fns | existing | Date arithmetic for 30-day window | Already imported in `performance.ts` — use same pattern |
| cn (clsx/tailwind-merge) | existing | Conditional class merging for green/red cell colors | Already used throughout |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Recharts LineChart | SVG path hand-rolled | Recharts handles edge cases (single point, flat line); no upside to hand-rolling |
| RSC batch fetch | Client-side fetch per row | Client-side avoids RSC changes but causes N round-trips and layout shift |
| Client-side batch API route | RSC batch fetch | API route adds code; RSC has direct DB access already established |

**Installation:**
No new packages required. All dependencies are already installed.

---

## Architecture Patterns

### Recommended Project Structure

New file for the shared sparkline component:
```
src/components/price-sparkline.tsx   # Recharts LineChart wrapper, no axes
```

Changes to existing files:
```
src/components/holdings-table.tsx         # Add sparkline column + sparklineData prop
src/components/watchlist-table.tsx        # Add sparkline column + sparklineData prop
src/components/dcf-calculator.tsx         # Add sensitivity table section + tabular-nums
src/app/(app)/depots/[id]/page.tsx        # Add PriceCache batch query; pass sparkline data
src/app/(app)/watchlist/page.tsx          # Add PriceCache batch query; pass sparkline data
src/app/(app)/dcf/[ticker]/page.tsx       # No changes needed (DcfCalculator is self-contained)
```

### Pattern 1: Sparkline component (stripped-down Recharts)

**What:** A `<LineChart>` with no CartesianGrid, no XAxis/YAxis, no Tooltip, no Legend. Just a colored `<Line>`. Color determined by whether last price > first price (green) or not (red).
**When to use:** Every sparkline cell in holdings and watchlist tables.

```typescript
// src/components/price-sparkline.tsx
"use client";

import { LineChart, Line, ResponsiveContainer } from "recharts";

export interface SparklinePoint {
  close: number;
}

interface PriceSparklineProps {
  data: SparklinePoint[]; // chronological, oldest first
}

export function PriceSparkline({ data }: PriceSparklineProps) {
  if (data.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }

  const first = data[0].close;
  const last = data[data.length - 1].close;
  const isUp = last >= first;
  const strokeColor = isUp ? "rgb(34, 197, 94)" : "rgb(239, 68, 68)"; // green-500 / red-500

  return (
    <ResponsiveContainer width="100%" height={32}>
      <LineChart data={data}>
        <Line
          type="monotone"
          dataKey="close"
          stroke={strokeColor}
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
```

Key points:
- `isAnimationActive={false}` — prevents animation flash on table renders
- No axes/tooltip/legend — minimizes bundle overhead and visual noise
- `height={32}` — compact enough for table rows (adjust to taste)
- Color logic: compare first vs last close in the 30-day window

### Pattern 2: RSC batch-fetch sparkline data

**What:** In the depot RSC page and watchlist RSC page, query PriceCache for all tickers in one SQL query (30-day window, batch).
**When to use:** At the RSC level, alongside existing fundamentals batch query.

```typescript
// Inside depot RSC page (src/app/(app)/depots/[id]/page.tsx)
// Add alongside the existing fundamentalsCache query:

const thirtyDaysAgo = new Date();
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

const priceHistoryRows = await prisma.priceCache.findMany({
  where: {
    ticker: { in: tickers },
    date: { gte: thirtyDaysAgo },
  },
  select: { ticker: true, date: true, close: true },
  orderBy: { date: "asc" },
});

// Group by ticker for easy lookup
const sparklineMap = new Map<string, Array<{ close: number }>>();
for (const row of priceHistoryRows) {
  if (row.close == null) continue;
  const arr = sparklineMap.get(row.ticker) ?? [];
  arr.push({ close: row.close.toNumber() });
  sparklineMap.set(row.ticker, arr);
}

// Then in holdingsDisplay mapping:
return {
  // ...existing fields...
  sparklineData: sparklineMap.get(h.ticker) ?? [],
};
```

Caveats:
- `close` is `Decimal?` in schema — must call `.toNumber()` before RSC boundary
- `date` is `DateTime` — no serialization needed (used only for ordering, not passed to client)
- Empty array `[]` is the empty state signal to `PriceSparkline` (renders `—`)

### Pattern 3: HoldingRow / WatchlistRow type extension

**What:** Add `sparklineData: Array<{ close: number }>` to both row types.

```typescript
// In holdings-table.tsx:
export interface HoldingRow {
  // ...existing fields...
  sparklineData: Array<{ close: number }>; // empty array = no history
}

// In watchlist-table.tsx:
export interface WatchlistRow {
  // ...existing fields...
  sparklineData: Array<{ close: number }>; // empty array = no history
}
```

In the table, add a new `<TableHead>` and `<TableCell>` for the sparkline column. The cell renders `<PriceSparkline data={row.sparklineData} />`.

Column placement recommendation: after "Current Price" column (logically adjacent to price data). On mobile, hide with `hidden sm:table-cell` on both `<TableHead>` and `<TableCell>` since holdings table is already wide.

```typescript
// TableHead:
<TableHead className="hidden sm:table-cell w-24">Trend</TableHead>

// TableCell (per row):
<TableCell className="hidden sm:table-cell w-24 p-1">
  <PriceSparkline data={row.sparklineData} />
</TableCell>
```

### Pattern 4: DCF Sensitivity Table (pure client computation)

**What:** A 5×5 grid computed inside `DcfCalculator` using current `inputs` state. 5 discount rates (columns) × 5 terminal growth rates (rows). Each cell: call `computeDcf()`, display intrinsic value + margin of safety.

**Axis generation:**
```typescript
// Inside DcfCalculator, derived from inputs state:
function generateAxis(center: number, steps: number, stepSize: number): number[] {
  return Array.from({ length: steps * 2 + 1 }, (_, i) =>
    Math.max(0, center + (i - steps) * stepSize)  // clamp to 0 for growth rate
  );
}

const STEP_SIZE = 0.01; // 1% per step
const STEPS = 2;        // ±2 steps

const discountRates = generateAxis(inputs.discountRate, STEPS, STEP_SIZE);
// e.g. [0.08, 0.09, 0.10, 0.11, 0.12]

const growthRates = generateAxis(inputs.terminalGrowthRate, STEPS, STEP_SIZE);
// e.g. [0.01, 0.02, 0.03, 0.04, 0.05]
// growth rate must stay below discount rate for computeDcf to return a result
```

**Cell computation:**
```typescript
function computeCell(discountRate: number, terminalGrowthRate: number): {
  intrinsicValue: number | null;
  marginPct: number | null;
  isUndervalued: boolean;
} {
  if (inputs.baseFcf == null || inputs.sharesOutstanding == null) {
    return { intrinsicValue: null, marginPct: null, isUndervalued: false };
  }
  const result = computeDcf({
    ...inputs,
    discountRate,
    terminalGrowthRate,
    baseFcf: inputs.baseFcf,
    sharesOutstanding: inputs.sharesOutstanding,
  });
  if (isDcfError(result)) {
    return { intrinsicValue: null, marginPct: null, isUndervalued: false };
  }
  const margin = currentPrice != null
    ? computeMarginOfSafety(result.intrinsicValuePerShare, currentPrice)
    : null;
  return {
    intrinsicValue: result.intrinsicValuePerShare,
    marginPct: margin?.marginPct ?? null,
    isUndervalued: currentPrice != null && result.intrinsicValuePerShare > currentPrice,
  };
}
```

**Empty state check:** Hide table entirely if `inputs.baseFcf == null || inputs.sharesOutstanding == null`. Show note: "Sensitivity table requires FCF data."

**Table layout:** Discount rate as columns (header row), terminal growth rate as rows (row headers). This matches standard finance sensitivity table convention.

**Cell rendering:**
```typescript
// Cell background: green if undervalued, red if overvalued
const cellBg = cell.isUndervalued
  ? "bg-green-950/40 border-green-800/40"
  : "bg-red-950/40 border-red-800/40";

// Two-line cell content:
<td className={`border p-1.5 text-center text-xs tabular-nums ${cellBg}`}>
  <div className="font-medium">
    {cell.intrinsicValue != null ? formatCurrency(cell.intrinsicValue, currency) : "—"}
  </div>
  <div className="text-muted-foreground text-[10px] mt-0.5">
    {cell.marginPct != null
      ? `${cell.marginPct >= 0 ? "+" : ""}${cell.marginPct.toFixed(0)}%`
      : "—"}
  </div>
</td>
```

### Pattern 5: DCF Calculator tabular-nums + thousand separators

**What:** Apply `tabular-nums` class and `toLocaleString` formatting to large numbers in the DCF Results panel.

```typescript
// Replace: formatCurrency(result.intrinsicValuePerShare, currency)
// With a formatter that handles thousand separators:

function formatCurrency(value: number, currency: string | null, decimals = 2): string {
  const formatted = value.toLocaleString("de-DE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return currency ? `${formatted} ${currency}` : formatted;
}
```

Note: `de-DE` locale uses `.` as thousands separator and `,` as decimal — matches existing pattern in `DepotPerformanceChart` (verified in codebase). Alternatively use `en-US` if the app displays EUR amounts with US-style formatting. Check existing usage in `DepotPerformanceChart.tsx` — it uses `de-DE`. Follow that convention.

For FCF/shares inputs display, add `className="tabular-nums"` to result display `<p>` elements.

### Anti-Patterns to Avoid

- **Client-side per-row sparkline fetch:** N fetch calls, layout shift, violates the SWR/batch pattern established in Phase 5. Always batch at RSC level.
- **Animation enabled in sparklines:** `isAnimationActive` defaults to `true` in Recharts — causes distracting animations on table re-renders. Set to `false`.
- **Responsive container height 0:** If `<ResponsiveContainer>` is inside a `<td>` without an explicit height, it can compute to 0. Always set explicit `height` prop.
- **Passing Date objects across RSC boundary:** `PriceCache.date` is `DateTime`. Do not serialize it into the `sparklineData` array — only pass `close: number`.
- **Computing sensitivity matrix in render:** Use `useMemo` to gate the 25 `computeDcf()` calls on the relevant input changes.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Sparkline chart | Custom SVG path | Recharts `LineChart` | Edge cases: single data point, flat line, negative values, responsive sizing |
| Number formatting with thousand separators | Manual string splitting | `toLocaleString()` | Locale-aware, handles edge cases (negative, fractional, very large numbers) |
| DCF computation for sensitivity cells | Duplicate math | `computeDcf()` from `@/lib/dcf` | Already handles invalid_rates error case; DRY |

**Key insight:** Recharts handles the degenerate cases that make SVG sparklines tricky — single point (renders dot or nothing gracefully), flat line (no divide-by-zero in scaling), responsive width without explicit pixel measurements.

---

## Common Pitfalls

### Pitfall 1: ResponsiveContainer height: 0 in table cells
**What goes wrong:** Table cells have no default height; `<ResponsiveContainer>` inherits `height: 100%` which resolves to 0 and renders nothing.
**Why it happens:** Recharts `ResponsiveContainer` with `height="100%"` (its default) requires an explicit parent height.
**How to avoid:** Always pass explicit `height={32}` (or whatever pixel value) to `<ResponsiveContainer>` when inside a `<td>`.
**Warning signs:** Empty sparkline cells with no error; inspect element shows 0×0 SVG.

### Pitfall 2: Recharts animation causing table flicker
**What goes wrong:** Every time parent state changes (e.g., tag filter in watchlist), all sparklines animate from 0.
**Why it happens:** `isAnimationActive` defaults to `true` in Recharts `<Line>`.
**How to avoid:** Set `isAnimationActive={false}` on the `<Line>` element.

### Pitfall 3: Decimal objects crossing RSC boundary
**What goes wrong:** `priceCache.close` is `Prisma.Decimal` — cannot be serialized across RSC boundary. TypeError at runtime.
**Why it happens:** Prisma Decimal is not a plain JSON-serializable type.
**How to avoid:** Call `.toNumber()` on each `close` value in the RSC before adding to `sparklineData`.
**Warning signs:** "Only plain objects, and a few built-ins can be passed to Client Components" error in dev console.

### Pitfall 4: Sensitivity table overflow on mobile
**What goes wrong:** A 5-column table inside the DCF card overflows on narrow viewports.
**Why it happens:** 5 data columns + 1 row header = 6 columns; each cell has content.
**How to avoid:** Wrap the sensitivity table in `<div className="overflow-x-auto">`. Cell padding should be tight (`p-1` or `p-1.5`), text `text-xs`.

### Pitfall 5: Growth rate ≥ discount rate in sensitivity cells
**What goes wrong:** When terminal growth rate axis value meets or exceeds discount rate column value, `computeDcf()` returns `{ error: "invalid_rates" }`.
**Why it happens:** Gordon Growth Model requires `discountRate > terminalGrowthRate`.
**How to avoid:** Check `isDcfError(result)` for each cell and render `—` in that cell. The ±2% axis ranges can produce these invalid combos (e.g., discount=8%, growth=8%).

### Pitfall 6: Sparkline column breaking CASH row
**What goes wrong:** The CASH row in holdings table has `—` in many columns; the sparkline column needs the same treatment.
**Why it happens:** CASH is not a ticker with price history.
**How to avoid:** In the CASH row, render `<TableCell className="text-muted-foreground">—</TableCell>` for the sparkline column (same pattern as the existing CASH row cells).

### Pitfall 7: WatchlistTable colSpan mismatch after adding sparkline column
**What goes wrong:** The "No entries match the selected filters" empty state uses `colSpan={7}` (currently 7 columns). Adding a sparkline column makes it 8.
**Why it happens:** Hard-coded `colSpan` value.
**How to avoid:** Update `colSpan` to match the new total column count after adding the sparkline column.

---

## Code Examples

Verified patterns from codebase:

### Existing Recharts usage (DepotPerformanceChart pattern)
```typescript
// Source: src/components/depot-performance-chart.tsx
import { ComposedChart, Line, ResponsiveContainer } from "recharts";

<ResponsiveContainer width="100%" height={350}>
  <ComposedChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
    <Line
      type="monotone"
      dataKey="marketValue"
      stroke="hsl(var(--chart-1))"
      strokeWidth={2}
      dot={false}
    />
  </ComposedChart>
</ResponsiveContainer>
```

### PriceCache 30-day batch query (Prisma pattern)
```typescript
// Follows pattern established in src/app/(app)/depots/[id]/page.tsx
// (batch fundamentals query pattern)
const thirtyDaysAgo = new Date();
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

const priceHistoryRows = await prisma.priceCache.findMany({
  where: {
    ticker: { in: tickers },   // batch for all tickers
    date: { gte: thirtyDaysAgo },
  },
  select: { ticker: true, close: true }, // omit date — only need close values ordered
  orderBy: { date: "asc" },              // chronological for sparkline left-to-right
});
```

### Color-coded table cells (holdings P&L pattern)
```typescript
// Source: src/components/holdings-table.tsx lines 76-84
const pnlIsPositive = row.unrealizedPnl !== null && !row.unrealizedPnl.startsWith('-');
const pnlIsNegative = row.unrealizedPnl !== null && row.unrealizedPnl.startsWith('-');
const pnlClass = pnlIsPositive
  ? 'text-green-500'
  : pnlIsNegative
    ? 'text-red-500'
    : 'text-muted-foreground';
```

### Locale-aware number formatting (DepotPerformanceChart pattern)
```typescript
// Source: src/components/depot-performance-chart.tsx lines 56-59
point.investedCapital.toLocaleString("de-DE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
```

### tabular-nums in table cells (holdings pattern)
```typescript
// Source: src/components/holdings-table.tsx line 93
<TableCell className="tabular-nums">{stripTrailingZeros(row.quantity)}</TableCell>
```

### useMemo for expensive derived state (dcf-calculator pattern)
```typescript
// Source: src/components/dcf-calculator.tsx lines 151-166
const apiResult = useMemo(() => {
  if (apiDefaults.fcf == null || apiDefaults.sharesOutstanding == null) return null;
  const result = computeDcf(dcfInputs);
  if (isDcfError(result)) return null;
  return result;
}, [apiDefaults]);
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| formatCurrency without thousand separators | `toLocaleString()` with locale options | Phase 11 | Large FCF values (billions) become readable |
| No sparklines | Recharts LineChart in table cell | Phase 11 | Visual trend context at a glance |

**Decisions confirmed by codebase review:**
- The app uses `de-DE` locale formatting (verified in `DepotPerformanceChart`)
- `tabular-nums` is already used in holdings and watchlist tables (confirmed)
- `formatKpi` returns 'N/A' not '—' for missing KPI data, but the existing codebase uses '—' as a dash for non-applicable cells (CASH row, WatchlistTable price when null). Sparkline empty state uses '—' to match the non-applicable pattern.

---

## Open Questions

1. **Watchlist sparkline data for newly-added tickers**
   - What we know: When a user adds a new ticker to the watchlist, `kpisLoading` polling fires to warm the cache. `PriceCache` may be empty if the ticker was never seen before.
   - What's unclear: Does the SWR cache warm also write PriceCache history? Or only the current price?
   - Recommendation: Check `writePriceCache` in `src/lib/stock/cache.ts` — if it only writes today's price (not history), newly-added tickers will show `—` sparkline until the nightly refresh job backfills 30 days. This is acceptable behavior; document it. Sparkline empty state (`—`) handles it gracefully.

2. **DCF sensitivity table — layout: discount rate as columns or rows?**
   - What we know: CONTEXT.md says "Claude's discretion" on exact layout.
   - Recommendation: Discount rate as columns (header row), terminal growth rate as rows. This is the finance industry standard for DCF sensitivity tables. Fewer rows is easier on mobile (5 rows + header = 6, vs 5 columns + 1 row header = typical table shape that fits better in overflow-x-auto).

3. **Holdings table sparkline column position**
   - What we know: CONTEXT.md says "Claude's discretion". Table currently has 11 columns.
   - Recommendation: Insert after "Current Price" column (index position 4 in the header). Logically, trend follows price. Column width: `w-24` with `hidden sm:table-cell` to suppress on mobile.

---

## Sources

### Primary (HIGH confidence)
- Codebase direct read — `src/components/depot-performance-chart.tsx` — Recharts usage pattern
- Codebase direct read — `src/components/holdings-table.tsx` — HoldingRow type and table structure
- Codebase direct read — `src/components/watchlist-table.tsx` — WatchlistRow type; colSpan=7 noted
- Codebase direct read — `src/components/dcf-calculator.tsx` — full DcfCalculator component; inputs state; computeDcf usage
- Codebase direct read — `src/lib/dcf.ts` — computeDcf, computeMarginOfSafety, isDcfError, DCF_DEFAULTS
- Codebase direct read — `src/app/(app)/depots/[id]/page.tsx` — RSC batch query pattern; Decimal serialization
- Codebase direct read — `src/app/(app)/watchlist/page.tsx` — watchlist RSC batch query pattern
- Codebase direct read — `prisma/schema.prisma` — PriceCache: `{ticker, date, close: Decimal?, currency}`
- Codebase direct read — `src/lib/stock/cache.ts` — PriceCache TTL and write pattern

### Secondary (MEDIUM confidence)
- package.json — recharts@2.15.4 confirmed installed
- Recharts v2 docs (training knowledge, cross-referenced with codebase usage) — LineChart, ResponsiveContainer, Line props including `isAnimationActive`, `dot`, `strokeWidth`

### Tertiary (LOW confidence)
- None

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries confirmed in package.json and codebase; no new installs needed
- Architecture: HIGH — based on direct codebase reads of all affected files; patterns are established and consistent
- Pitfalls: HIGH — derived from direct code inspection (colSpan=7, Decimal boundary, CASH row structure, animation defaults)

**Research date:** 2026-02-28
**Valid until:** 2026-03-28 (stable stack, no fast-moving dependencies)
