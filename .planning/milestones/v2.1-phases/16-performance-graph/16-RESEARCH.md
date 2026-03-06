# Phase 16: Performance Graph - Research

**Researched:** 2026-03-01
**Domain:** Recharts stacked area chart, performance timeline computation, Y-axis dynamic scaling
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Cash Area Visualization**
- Cash shown as a stacked gray area at the bottom of the chart, with stock holdings stacked on top — the top of the stack = total depot value
- Solid gray fill (muted gray, ~30% opacity), no border line — subtle, doesn't compete with main lines
- All transaction types affect cash balance: CASH_IN adds, CASH_OUT/BUY reduces, SELL/DIVIDEND add to it
- Hidden completely when a depot has zero cash throughout its history — no legend entry, no tooltip row, no area rendered (same pattern as the existing conditional dashed total return line)

**Y-Axis Scaling**
- Data-range with padding baseline — Y-axis starts near the minimum value in the visible range with ~10% padding below, maximizing visual detail
- Auto-scale to total depot value (full stacked height: cash + holdings) — the top of the stack is always visible, padding below the cash area
- Re-scale on every time preset change — switching from "All" to "1M" zooms the Y-axis to that month's data range
- Abbreviated tick labels — 10K, 150K, 1.2M format for compact display

**Market Value Line Meaning**
- Main bold line = total depot value (holdings + cash) — this is the top of the stacked area
- Invested capital = total money put in — tracks all CASH_IN minus CASH_OUT
- Green/red gap between invested capital and total depot value shows gain/loss
- Remove the dashed Total Return line — redundant now that main line IS total value (holdings + cash)

**Chart Interactions & Tooltip**
- Tooltip shows full breakdown: Total Depot Value, Stock Holdings, Cash Balance, Invested Capital, Gain/Loss
- Gain/loss shows both amount and percentage — e.g. "+12,340 (+8.2%)"
- Color-coded gain/loss — green text for gains, red for losses
- Time presets unchanged — keep existing 1M, 3M, 6M, 1Y, All, Custom

### Claude's Discretion
- Exact gray opacity and color token for cash area
- Y-axis padding percentage (suggested ~10% but can adjust for visual balance)
- Tooltip layout and spacing
- Loading/transition behavior when switching time presets
- How to handle edge cases (e.g., negative cash balances from data inconsistencies)

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| PERF-01 | Y-axis scales dynamically to the data range (no fixed 0 baseline) | Compute `yDomain` explicitly from data in component; pass `[min, max]` numbers to `<YAxis domain>` — avoids Recharts stacked-domain bug |
| PERF-02 | Gray area shows idle cash balance over time (cash from CASH_IN/OUT, DIVIDEND, BUY/SELL) | New `cashBalance` field in `ChartPoint`; tracked in `computePerformanceTimeline` replay loop alongside existing state |
| PERF-03 | Market value line includes cash balance (total depot value, not just stock holdings) | New `totalDepotValue = stockHoldings + cashBalance` field in `ChartPoint`; replaces the current `marketValue` line in chart |
</phase_requirements>

## Summary

Phase 16 modifies two files — `src/lib/performance.ts` (the computation layer) and `src/components/depot-performance-chart.tsx` (the rendering layer) — to deliver three interrelated changes: a running cash balance tracked per day, a stacked area visualization, and a dynamic Y-axis that zooms to the visible data range.

The computation change is straightforward: the existing incremental replay loop in `computePerformanceTimeline()` already processes all transaction types but skips CASH_IN/CASH_OUT. Adding cash tracking means maintaining a `cashBalance` running total during replay (CASH_IN/DIVIDEND adds, CASH_OUT/BUY reduces, SELL adds). The output `ChartPoint` type gains two new fields: `cashBalance` and `totalDepotValue` (= existing `marketValue` stock holdings value + `cashBalance`). The existing `marketValue` field name can be repurposed or renamed to `stockHoldings` to avoid confusion.

The rendering change requires transitioning from the current three-layer model (investedCapital area + gap area + marketValue line + optional dividendAccumulated dashed line) to a cleaner four-layer stacked model: invested capital area, cash gray area stacked on top of it, stock holdings colored area stacked on top of cash, and a bold line at the top representing total depot value. The critical Recharts pitfall is that `domain={['dataMin', 'dataMax']}` on `<YAxis>` does not reliably work with stacked areas — the stacked cumulative totals are not reflected. The safe solution is to compute `yDomain` manually in the component from the visible data array and pass explicit `[number, number]` values.

**Primary recommendation:** Extend `ChartPoint` with `cashBalance` + `totalDepotValue`, update the replay loop, then rebuild the chart as a stacked `ComposedChart` with explicit `yDomain` computed from `data` using `useMemo`.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| recharts | 2.15.4 | Chart rendering | Already in project; `ComposedChart` + `Area stackId` handles stacked areas |
| date-fns | ^4.1.0 | Date formatting for axis ticks | Already in project |
| @prisma/client | ^7.4.1 (generated) | DB access in `performance.ts` | Already in project |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `src/lib/format.ts` formatNumber | Project util | Abbreviated tick labels (10k, 1.2M) | Already used on YAxis tickFormatter |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| recharts stacked Area | D3 custom rendering | D3 gives full control but is ~10x more code; recharts already used |
| Manual yDomain calculation | `domain={['dataMin', 'dataMax']}` | Recharts stacked domain bug makes 'dataMin'/'dataMax' unreliable with stackId |

**Installation:**
No new packages needed.

## Architecture Patterns

### Recommended Project Structure
No new files needed. Changes are confined to:
```
src/lib/performance.ts          # ChartPoint type + computePerformanceTimeline()
src/components/depot-performance-chart.tsx   # Chart rendering + tooltip
```

### Pattern 1: Stacked Areas with stackId in ComposedChart
**What:** Multiple `<Area>` components with the same `stackId` prop stack their values cumulatively. The first Area sits at the base, each subsequent Area stacks on top.
**When to use:** When you have additive components (cash at bottom, stock holdings on top) that sum to a total.
**Example:**
```tsx
// Source: Recharts official docs — stackId prop on Area
<ComposedChart data={data}>
  {/* Base: Invested capital — subtle filled area, no stackId (reference line) */}
  <Area
    type="monotone"
    dataKey="investedCapital"
    stroke="hsl(var(--chart-2))"
    strokeWidth={1}
    fill="url(#investedGradient)"
    dot={false}
  />

  {/* Stack layer 1: cash at bottom */}
  <Area
    type="monotone"
    dataKey="cashBalance"
    stackId="depot"
    stroke="none"
    fill="rgba(120, 120, 120, 0.30)"
    dot={false}
  />

  {/* Stack layer 2: stock holdings on top of cash */}
  <Area
    type="monotone"
    dataKey="stockHoldings"
    stackId="depot"
    stroke="hsl(var(--chart-1))"
    strokeWidth={0}
    fill={gapFillColor}
    dot={false}
  />

  {/* Bold line at top of stack = total depot value */}
  <Line
    type="monotone"
    dataKey="totalDepotValue"
    stroke="hsl(var(--chart-1))"
    strokeWidth={2}
    dot={false}
  />
</ComposedChart>
```

### Pattern 2: Manual yDomain to avoid Recharts stacked-domain bug
**What:** Compute explicit numeric `[min, max]` from the visible data array in the component. Pass this to `<YAxis domain={yDomain}>`. This bypasses Recharts' unreliable `'dataMin'/'dataMax'` behavior when `stackId` is used.
**When to use:** Always when mixing stacked areas with non-zero Y-axis baseline.
**Example:**
```tsx
// Compute in component — called every time visibleData changes
const yDomain = useMemo<[number, number]>(() => {
  if (data.length === 0) return [0, 1];
  // The stacked top = totalDepotValue (the maximum stack height per day)
  const allTotals = data.map(p => p.totalDepotValue);
  const allBases = data.map(p => Math.min(p.investedCapital, p.cashBalance > 0 ? p.cashBalance : p.investedCapital));
  const yMin = Math.min(...allBases);
  const yMax = Math.max(...allTotals);
  const range = yMax - yMin;
  const padding = range * 0.10;
  return [Math.max(0, yMin - padding), yMax + padding * 0.5];
}, [data]);

<YAxis domain={yDomain} tickFormatter={(v: number) => formatNumber(v, 0)} />
```

### Pattern 3: Conditional cash area rendering
**What:** Check whether any data point has `cashBalance > 0` before rendering the cash `<Area>`. This mirrors the existing `hasDividends` conditional pattern already in the component.
**Example:**
```tsx
const hasCash = data.some(p => p.cashBalance > 0);

{hasCash && (
  <Area
    type="monotone"
    dataKey="cashBalance"
    stackId="depot"
    stroke="none"
    fill="rgba(120, 120, 120, 0.30)"
    dot={false}
  />
)}
```

### Pattern 4: Cash balance tracking in replay loop
**What:** Add a `cashBalance` running Decimal alongside the existing `investedCapital` and `dividendAccumulated` state in `computePerformanceTimeline()`.
**Example:**
```typescript
// In the replay loop (Step 3 of computePerformanceTimeline)
let cashBalance = new Prisma.Decimal(0);

// Inside the txnIdx while loop:
if (txn.type === 'CASH_IN') {
  cashBalance = cashBalance.plus(txn.price.times(fxRate));
  investedCapital = investedCapital.plus(txn.price.times(fxRate));
} else if (txn.type === 'CASH_OUT') {
  cashBalance = cashBalance.minus(txn.price.times(fxRate));
  investedCapital = investedCapital.minus(txn.price.times(fxRate));
} else if (txn.type === 'BUY') {
  // Existing BUY logic PLUS: cash is spent
  cashBalance = cashBalance
    .minus(txn.quantity!.times(txn.price).times(fxRate))
    .minus(txn.fees.times(fxRate));
  // (existing investedCapital logic unchanged)
} else if (txn.type === 'SELL') {
  // Existing SELL logic PLUS: cash received
  cashBalance = cashBalance
    .plus(txn.quantity!.times(txn.price).times(fxRate))
    .minus(txn.fees.times(fxRate));
} else if (txn.type === 'DIVIDEND') {
  // Existing dividendAccumulated PLUS: cash received
  cashBalance = cashBalance.plus(txn.price.times(fxRate));
}

// In points.push():
points.push({
  date: dateStr,
  investedCapital: investedCapital.toNumber(),
  stockHoldings: marketValue.toNumber(),       // renamed from marketValue
  cashBalance: Math.max(0, cashBalance.toNumber()), // clamp negative to 0 for chart
  totalDepotValue: marketValue.plus(Prisma.Decimal.max(cashBalance, new Prisma.Decimal(0))).toNumber(),
  dividendAccumulated: dividendAccumulated.toNumber(),
  // totalReturn: removed (redundant — totalDepotValue now IS the full picture)
});
```

### Anti-Patterns to Avoid
- **Using `domain={['dataMin', 'dataMax']}` on YAxis with stackId Areas:** Recharts does not compute cumulative stacked max for the domain. The axis will clip the stacked columns. Always compute the domain explicitly.
- **Treating `marketValue` (stock-only) as the main bold line:** After Phase 16, the bold line must be `totalDepotValue`. The existing `marketValue` field should be renamed to `stockHoldings` in `ChartPoint` to avoid confusion.
- **Removing the existing gain/loss gap coloring:** The green/red gap between `investedCapital` area and the top of the stacked area (totalDepotValue) must be preserved. The gap fill is a separate `<Area dataKey="totalDepotValue">` with `strokeWidth={0}` and `fill={gapFillColor}` layered under the stacked group.
- **Applying `cashBalance` to investedCapital computation incorrectly:** CASH_IN increases both `cashBalance` AND `investedCapital` (money put in). CASH_OUT decreases both. BUY/SELL move money between cash and holdings but do NOT change investedCapital (money in the depot total stays the same). This is the key accounting distinction.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Stacked area visualization | Custom SVG path mathematics | `<Area stackId="depot">` in recharts | Recharts handles stacking, clipping, animation |
| Number abbreviation on axis | Custom tick formatter | `formatNumber(v, 0)` from `src/lib/format.ts` | Already handles 10k, 1.2M thresholds correctly |
| Date formatting on X axis | Manual template strings | `format(parseISO(d), 'MMM yy')` (date-fns) | Already used in current chart |

**Key insight:** The only truly custom logic needed is the manual `yDomain` computation (5 lines) and the `cashBalance` tracking in the replay loop. Everything else reuses existing patterns.

## Common Pitfalls

### Pitfall 1: Recharts stackId + YAxis domain mismatch
**What goes wrong:** The stacked total (cashBalance + stockHoldings) can exceed the `'dataMax'` value Recharts computes per-series, causing the top of the stack to be cut off by the YAxis domain.
**Why it happens:** Recharts computes `dataMax` from individual series values, not from the cumulative stacked total. When using `stackId`, the visual peak is the sum of all stacked series, but the domain only knows about individual series.
**How to avoid:** Compute `yDomain` manually using `Math.max(...data.map(p => p.totalDepotValue))` — which equals the true stacked maximum because `totalDepotValue = stockHoldings + cashBalance`.
**Warning signs:** Top of stacked area is clipped; chart appears to have a flat ceiling.

### Pitfall 2: investedCapital accounting when CASH_IN/OUT is added
**What goes wrong:** The current `computePerformanceTimeline` skips CASH_IN and CASH_OUT, treating them as outside the "invested capital" concept. But CONTEXT.md defines `investedCapital` as "total money put in" = all CASH_IN minus CASH_OUT. These must now be included.
**Why it happens:** The original implementation was designed for a stock-only depot model before cash tracking was a concern.
**How to avoid:** In the replay loop, CASH_IN increases `investedCapital` and `cashBalance`. CASH_OUT decreases both. BUY decreases `cashBalance` only (money moves from cash to holdings — investedCapital unchanged). SELL increases `cashBalance` only. DIVIDEND increases both `cashBalance` and `dividendAccumulated`.
**Warning signs:** `investedCapital` chart line stays at 0 even after cash deposits; or it dips below 0 after SELL transactions.

### Pitfall 3: Negative cashBalance from data inconsistencies
**What goes wrong:** If a user has BUY transactions without prior CASH_IN entries (e.g., they added holdings directly without funding first), `cashBalance` goes negative.
**Why it happens:** Data entry patterns — users may not record every CASH_IN.
**How to avoid:** At chart-render time, clamp `cashBalance` to `Math.max(0, cashBalance)` before pushing to `ChartPoint`. In the tooltip, show the raw value (can explain the inconsistency). The chart area simply does not render below 0.
**Warning signs:** Gray cash area dips below the investedCapital baseline.

### Pitfall 4: Tooltip referencing stale ChartPoint field names
**What goes wrong:** After renaming `marketValue` → `stockHoldings` and adding `totalDepotValue` + `cashBalance`, the existing `CustomTooltip` references `point.totalReturn` and `point.marketValue` which no longer exist.
**Why it happens:** Type refactoring — the `ChartPoint` interface changes shape.
**How to avoid:** Update `ChartPoint`, then run TypeScript compilation to surface all broken references. The tooltip needs to show: Total Depot Value, Stock Holdings, Cash Balance, Invested Capital, Gain/Loss (amount + %).
**Warning signs:** TypeScript errors on `point.marketValue` and `point.totalReturn`.

### Pitfall 5: hasCash conditional must use allData not visibleData
**What goes wrong:** If the user selects "1M" preset but the cash deposits were all in the first month (now filtered out), `hasCash` in the visible slice is `false` — cash area disappears for a time range where it should still show (the cash is still there, just deposits happened earlier).
**Why it happens:** The time-range filtering in `depot-performance-section.tsx` slices `allData` client-side. The cash area visibility should be determined from the full depot history, not the visible slice.
**How to avoid:** Compute `hasCash` from `allData` (which `depot-performance-section.tsx` already maintains), and pass it as a prop to `DepotPerformanceChart`. Alternatively, since the cash balance is a running total, the `visibleData` points will have `cashBalance > 0` for any point where cash was ever deposited (it's a running total, not a delta) — so checking `visibleData.some(p => p.cashBalance > 0)` is actually safe.
**Warning signs:** Cash area flickers on/off when switching time presets.

## Code Examples

Verified patterns from the existing codebase and Recharts docs:

### Extended ChartPoint interface
```typescript
// Source: src/lib/performance.ts — extend existing interface
export interface ChartPoint {
  date: string;                  // ISO date string "YYYY-MM-DD"
  investedCapital: number;       // Total cash put in minus cash withdrawn
  stockHoldings: number;         // Market value of stock positions only (was: marketValue)
  cashBalance: number;           // Running cash balance (clamped to >= 0)
  totalDepotValue: number;       // stockHoldings + cashBalance (the main line)
  dividendAccumulated: number;   // Running total of dividend income received
  // totalReturn removed — redundant now that totalDepotValue includes cash
}
```

### Explicit yDomain computation
```tsx
// Source: component-level useMemo — avoids Recharts stacked-domain bug
const yDomain = useMemo<[number, number]>(() => {
  if (data.length === 0) return [0, 1];
  const yMax = Math.max(...data.map(p => p.totalDepotValue), ...data.map(p => p.investedCapital));
  const yMin = Math.min(...data.map(p => p.investedCapital), ...data.map(p => p.cashBalance > 0 ? 0 : p.stockHoldings));
  const range = yMax - yMin || 1;
  const padding = range * 0.10;
  return [Math.max(0, yMin - padding), yMax + padding * 0.5];
}, [data]);
```

### Stacked chart structure in JSX
```tsx
// Source: Recharts ComposedChart + Area stackId pattern
<ComposedChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
  <defs>
    <linearGradient id="investedGradient" x1="0" y1="0" x2="0" y2="1">
      <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
      <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0.05} />
    </linearGradient>
  </defs>

  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
  <XAxis dataKey="date" tickFormatter={...} ... />
  <YAxis domain={yDomain} tickFormatter={(v) => formatNumber(v, 0)} ... />
  <Tooltip content={<CustomTooltip hasCash={hasCash} />} />

  {/* Reference baseline: invested capital */}
  <Area type="monotone" dataKey="investedCapital"
    stroke="hsl(var(--chart-2))" strokeWidth={1}
    fill="url(#investedGradient)" dot={false} />

  {/* Gap fill between investedCapital and totalDepotValue */}
  <Area type="monotone" dataKey="totalDepotValue"
    stroke="none" strokeWidth={0}
    fill={gapFillColor} dot={false} />

  {/* Stack layer 1: cash balance (gray, bottom of stack) */}
  {hasCash && (
    <Area type="monotone" dataKey="cashBalance"
      stackId="depot"
      stroke="none" fill="rgba(120, 120, 120, 0.30)"
      dot={false} />
  )}

  {/* Stack layer 2: stock holdings (on top of cash) */}
  <Area type="monotone" dataKey="stockHoldings"
    stackId="depot"
    stroke="none" fill="transparent"
    dot={false} />

  {/* Bold line: total depot value = top of stack */}
  <Line type="monotone" dataKey="totalDepotValue"
    stroke="hsl(var(--chart-1))" strokeWidth={2} dot={false} />
</ComposedChart>
```

### Updated tooltip
```tsx
function CustomTooltip({ active, payload, hasCash }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload as ChartPoint;
  const gainLoss = point.totalDepotValue - point.investedCapital;
  const gainLossPct = point.investedCapital > 0
    ? (gainLoss / point.investedCapital) * 100
    : 0;
  const isPositive = gainLoss >= 0;

  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-md text-sm">
      <p className="font-medium mb-1">{format(parseISO(point.date), "MMM d, yyyy")}</p>
      <div className="space-y-0.5">
        <p className="text-muted-foreground">
          Total Value: <span className="text-foreground font-medium">{formatNumber(point.totalDepotValue)}</span>
        </p>
        <p className="text-muted-foreground">
          Stock Holdings: <span className="text-foreground font-medium">{formatNumber(point.stockHoldings)}</span>
        </p>
        {hasCash && (
          <p className="text-muted-foreground">
            Cash: <span className="text-foreground font-medium">{formatNumber(point.cashBalance)}</span>
          </p>
        )}
        <p className="text-muted-foreground">
          Invested: <span className="text-foreground font-medium">{formatNumber(point.investedCapital)}</span>
        </p>
        <p className="text-muted-foreground">
          Gain/Loss:{" "}
          <span className={`font-medium ${isPositive ? "text-green-500" : "text-red-500"}`}>
            {isPositive ? "+" : ""}{formatNumber(gainLoss)} ({isPositive ? "+" : ""}{gainLossPct.toFixed(2)}%)
          </span>
        </p>
      </div>
    </div>
  );
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Fixed 0 baseline YAxis | Explicit yDomain with ~10% padding | Phase 16 | Movements visible without flat-line effect |
| marketValue = stock-only | totalDepotValue = stock + cash | Phase 16 | True depot value shown |
| CASH_IN/OUT ignored | CASH_IN/OUT tracked in cashBalance + investedCapital | Phase 16 | Cash-only depot users see correct numbers |
| Dashed totalReturn line for dividends | Removed (dividends become cash, reflected in totalDepotValue) | Phase 16 | Cleaner chart, no redundant line |

**Deprecated/outdated in Phase 16:**
- `ChartPoint.totalReturn`: Remove — `totalDepotValue` supersedes it
- `ChartPoint.marketValue`: Rename to `stockHoldings` for clarity
- Conditional dashed `totalReturn` line in chart: Remove — replaced by cleaner stacked model
- `hasDividends` conditional: Remove — no longer drives a separate series

## Open Questions

1. **Backward compatibility of `ChartPoint` rename**
   - What we know: `ChartPoint.marketValue` is referenced in `depot-kpi-cards.tsx` (currently uses `last.marketValue`), `depot-performance-chart.tsx`, and `depot-performance-section.tsx`
   - What's unclear: Whether `DepotKpiCards` should switch from `marketValue` to `totalDepotValue` as its "market value" KPI card value (it should — the user expects total depot value here now)
   - Recommendation: Rename `marketValue` → `stockHoldings` in `ChartPoint`, update `depot-kpi-cards.tsx` to use `last.totalDepotValue` for its "Market Value" KPI card and `last.stockHoldings` if a stock-only breakdown is needed

2. **Gap fill area ordering with stacked areas**
   - What we know: The green/red gap fill is a separate `<Area dataKey="totalDepotValue">` with no stackId (reference to total, not stacked). This may render on top of or below the stacked areas depending on Z-order (declaration order in JSX).
   - What's unclear: In ComposedChart, does declaring the gap-fill Area before the stacked Areas ensure it renders below them visually?
   - Recommendation: Place gap-fill Area before the stackId Areas in JSX (Recharts renders in declaration order); test visually. If z-order issues appear, use a `<defs>` gradient with low opacity for the gap instead.

3. **investedCapital before CASH_IN**
   - What we know: Current code skips CASH_IN/OUT for investedCapital. Depots that have BUY transactions without CASH_IN (common — user logs the trade directly) will have investedCapital = 0 until a BUY.
   - What's unclear: After the change, CASH_IN-less depots will have investedCapital only from BUY logic (as now). But if a user has BOTH CASH_IN AND BUY transactions, the investedCapital will now be double-counted (CASH_IN adds to investedCapital, then BUY does not further add).
   - Recommendation: This is the correct model — CASH_IN = money committed to depot (adds investedCapital), BUY = money moves from cash to stock (no change to investedCapital). The current BUY code adds to investedCapital — this must be removed once CASH_IN is tracked. For depots with only BUY (no CASH_IN), keep the BUY → investedCapital logic as fallback (or let it be 0 and rely on `stockHoldings` for context). **This accounting decision needs clarification in the PLAN.**

## Sources

### Primary (HIGH confidence)
- Recharts 2.15.4 package.json in project — confirmed version
- `src/lib/performance.ts` — direct source read; existing replay loop pattern confirmed
- `src/components/depot-performance-chart.tsx` — direct source read; existing series model confirmed
- `src/lib/format.ts` — direct source read; `formatNumber` already handles k/M abbreviation
- Recharts official API docs (https://recharts.github.io/en-US/api/YAxis/) — domain prop options confirmed

### Secondary (MEDIUM confidence)
- GitHub issue #441 (https://github.com/recharts/recharts/issues/441) — documents stacked area + domain mismatch, confirmed resolved via `allowDataOverflow`; safer to use explicit numeric domain
- WebSearch cross-reference: multiple sources confirm `stackId` prop on `<Area>` for stacking behavior

### Tertiary (LOW confidence)
- Z-order rendering of ComposedChart children — inferred from general SVG layering behavior; needs visual testing

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — recharts already in project at known version; no new dependencies
- Architecture: HIGH — existing code clearly shows the patterns to extend; stacked area pattern is standard recharts
- Pitfalls: HIGH for stacked-domain issue (documented in GitHub issues); MEDIUM for accounting edge cases (verified through code reading but not integration-tested)

**Research date:** 2026-03-01
**Valid until:** 2026-04-01 (recharts API is stable; these patterns don't change quickly)
