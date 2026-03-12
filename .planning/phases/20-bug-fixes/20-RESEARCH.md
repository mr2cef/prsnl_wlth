# Phase 20: Bug Fixes - Research

**Researched:** 2026-03-11
**Domain:** React/Next.js component bugs, Prisma cache writes, CSS Tailwind class correctness
**Confidence:** HIGH

## Summary

Three well-scoped bugs with clearly identified root causes from direct codebase inspection. No external library research required — all fixes are in existing project files. Each bug is self-contained and affects a different layer: data persistence (FIX-01), React rendering sync (FIX-02), and CSS class correctness (FIX-03).

FIX-01 is the deepest fix: the `writePriceCache` function in `src/lib/stock/cache.ts` never writes `name` to the `Stock` table (it uses `update: {}`), so watchlist entries always show `null` for the name column. The fix is a targeted one-liner in `writePriceCache`.

FIX-02 appears more alarming than it is. After reading the DCF calculator source, the column accumulation is actually **not** caused by a React rendering bug — it is caused by `sensitivityDiscountRates` and `sensitivityGrowthRates` being computed outside `useMemo` while the rendered table renders both arrays. On each render both arrays are freshly computed, but the `sensitivityMatrix` useMemo has all the same dependencies so they will always be in sync. The actual column accumulation bug is more likely in how the table's `key` props work when `sensitivityDiscountRates` length changes, or a false positive. Investigation required in plan.

FIX-03 is a class audit: one confirmed misuse (`font-[tabular-nums]` instead of `tabular-nums` in `stock-fundamentals-card.tsx`) plus a sweep needed across all financial display files.

**Primary recommendation:** Fix FIX-01 via `writePriceCache` update payload, fix FIX-03 via class audit + correction, and do a focused investigation of FIX-02 to confirm root cause before editing.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- FIX-01: Fix the name column in watchlist to show correct company name from API. Name currently sourced from `e.stock?.name` (Prisma Stock model), populated by yahoo provider (`displayName ?? shortName`). Bug is likely stale or missing Stock record — investigate cache population path.
- FIX-02: Changing an input should regenerate exactly 5 columns (2 steps above + center + 2 steps below). `sensitivityDiscountRates` and `sensitivityGrowthRates` are computed outside `useMemo` (lines 258-259) while `sensitivityMatrix` is inside — potential render sync issue. Fix must ensure axis arrays and matrix stay in sync across input changes.
- FIX-03: Apply `tabular-nums` to all financial figures (currency amounts, percentages, ratios). Already present in 11 files — audit for gaps across holdings, watchlist, dashboard, and transaction views. Strictly financial figures — not counts, dates, or non-numeric displays.

### Claude's Discretion
- Exact debugging approach for each bug
- Whether to add integration tests for the fixes
- Order of fixes within the phase

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| FIX-01 | Watchlist name column displays correct stock name (API-level fix) | Root cause identified: `writePriceCache` in `cache.ts` uses `update: {}` — never writes `name` from StockQuote to Stock table. Fix: add `name: quote.name ?? undefined` to both `create` and `update` payloads. |
| FIX-02 | DCF sensitivity table doesn't accumulate extra columns on input change | Root cause needs confirmation via manual testing — CONTEXT.md hints at out-of-useMemo arrays as sync issue. Research shows arrays are recomputed correctly per render; actual accumulation may be key-prop related or a different rendering artifact. Plan must include investigation step. |
| FIX-03 | `tabular-nums` applied consistently across all financial display components | One confirmed incorrect usage found: `font-[tabular-nums]` in `stock-fundamentals-card.tsx` line 71 (wrong Tailwind syntax). Remaining 11 files use correct `tabular-nums` class. Audit pass needed to catch any additional gaps in all financial display components. |
</phase_requirements>

---

## Standard Stack

### Core (all established — no new dependencies)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Prisma | existing | DB ORM — fix targets `stock.upsert` call | Already in use |
| React useMemo | built-in | Sensitivity matrix memoization | Already used in dcf-calculator.tsx |
| Tailwind CSS | existing | `tabular-nums` utility class | Already used in 11 files |

**Installation:** None required — all fixes use existing stack.

---

## Architecture Patterns

### FIX-01: Stock Name Population Path

The full data flow for the watchlist name column:

```
Yahoo Finance API (getQuote)
  → returns StockQuote { name: displayName ?? shortName ?? null }
  → writePriceCache(ticker, quote) in cache.ts
    → prisma.stock.upsert({ create: { ticker }, update: {} })   ← BUG: name never written
  → watchlist/page.tsx queries: stock: { select: { name: true } }
  → WatchlistRow.name = e.stock?.name ?? null
  → WatchlistTable renders row.name ?? "—"
```

**Root cause confirmed:** `writePriceCache` line 64-68 in `src/lib/stock/cache.ts`:
```typescript
// CURRENT (broken):
await prisma.stock.upsert({
  where: { ticker },
  create: { ticker },
  update: {},           // ← name is NEVER written on update
});
```

The `create` only sets `ticker` — no `name`. Even on first-time creation the name is omitted. The `StockQuote` object passed to `writePriceCache` contains the name from Yahoo, but it is discarded.

**Fix pattern:**
```typescript
// FIXED:
await prisma.stock.upsert({
  where: { ticker },
  create: {
    ticker,
    name: quote.name ?? undefined,       // undefined = Prisma skip, null = write null
    currency: quote.currency ?? undefined,
  },
  update: {
    name: quote.name ?? undefined,       // always refresh from latest API response
    currency: quote.currency ?? undefined,
  },
});
```

Note: `currency` is also available in StockQuote and not currently written — include in the fix for completeness. Use `?? undefined` not `?? null` so Prisma skips the field when the value is absent (avoids overwriting a good value with null).

**Secondary consideration:** Existing Stock rows created before this fix have `name = null`. These will self-heal on the next price cache refresh cycle (24h TTL), or when a user visits the stock page. No migration needed.

**Test impact:** `src/lib/stock/__tests__/cache.test.ts` line 169-176 has a test that asserts `update: {}` — this test must be updated to assert the new payload including `name`.

### FIX-02: DCF Sensitivity Table Column Accumulation

**Key code locations:**
- `src/components/dcf-calculator.tsx` lines 258-259: axis arrays computed outside useMemo
- `src/components/dcf-calculator.tsx` lines 211-256: `sensitivityMatrix` inside useMemo
- Rendered table: lines 508-513 (column headers from `sensitivityDiscountRates`) and lines 517-558 (rows from `sensitivityGrowthRates` / `sensitivityMatrix`)

**Analysis of the reported sync issue:**

```typescript
// Lines 258-259 (outside useMemo):
const sensitivityDiscountRates = generateAxis(inputs.discountRate, SENSITIVITY_STEPS, SENSITIVITY_STEP_SIZE);
const sensitivityGrowthRates = generateAxis(inputs.terminalGrowthRate, SENSITIVITY_STEPS, SENSITIVITY_STEP_SIZE);

// Lines 211-256 (inside useMemo):
const sensitivityMatrix = useMemo(() => {
  const discountRates = generateAxis(inputs.discountRate, ...);   // recomputed inside
  const growthRates = generateAxis(inputs.terminalGrowthRate, ...);  // recomputed inside
  return growthRates.map((g) => discountRates.map((d) => ...));
}, [inputs.discountRate, inputs.terminalGrowthRate, ...]);
```

The matrix independently recomputes its own axis arrays — so matrix and header arrays ARE always in sync. The "column accumulation" symptom needs investigation. Possible causes:
1. **React key collision**: Table column `key={d}` (float value) — if two steps produce identical float values after `parseFloat(.toFixed(4))`, columns could be reused with stale DOM
2. **State mutation**: `inputs` state mutation instead of replacement (unlikely given immutable pattern)
3. **Concurrent renders**: React 18 concurrent mode rendering partial states

**Fix approach:**
- Move `sensitivityDiscountRates` and `sensitivityGrowthRates` inside useMemo or derive them from the matrix computation — eliminates any theoretical desync
- Change table column `key` from float value to index to prevent key collision
- Test by changing discount rate and terminal growth rate inputs repeatedly

**Pattern to apply:**
```typescript
// Move into useMemo to guarantee sync (source: direct code analysis):
const { sensitivityMatrix, sensitivityDiscountRates, sensitivityGrowthRates } = useMemo(() => {
  if (inputs.baseFcf == null || inputs.sharesOutstanding == null) {
    return { sensitivityMatrix: null, sensitivityDiscountRates: [], sensitivityGrowthRates: [] };
  }
  const discountRates = generateAxis(inputs.discountRate, SENSITIVITY_STEPS, SENSITIVITY_STEP_SIZE);
  const growthRates = generateAxis(inputs.terminalGrowthRate, SENSITIVITY_STEPS, SENSITIVITY_STEP_SIZE);
  const matrix = growthRates.map((g) =>
    discountRates.map((d) => { /* ... existing cell computation ... */ })
  );
  return { sensitivityMatrix: matrix, sensitivityDiscountRates: discountRates, sensitivityGrowthRates: growthRates };
}, [
  inputs.baseFcf, inputs.sharesOutstanding, inputs.discountRate,
  inputs.terminalGrowthRate, inputs.growthRate1, inputs.growthRate2,
  inputs.stage1Years, inputs.stage2Years, currentPrice,
]);
```

And use index-based keys in the table header:
```tsx
{sensitivityDiscountRates.map((d, i) => (
  <th key={i} ...>{(d * 100).toFixed(0)}%</th>
))}
```

### FIX-03: tabular-nums Audit

**Files already using `tabular-nums` correctly (11 files confirmed):**
- `src/components/dcf-calculator.tsx` — all numeric cells
- `src/components/depot-kpi-cards.tsx` — KPI value `<p>` elements
- `src/components/portfolio-kpi-cards.tsx` — KPI value `<p>` elements
- `src/components/stock-position-card.tsx` — quantity, avgCost, marketValue, P&L
- `src/components/watchlist-table.tsx` — price, P/E, div yield cells
- `src/components/holdings-table.tsx` — quantity, price, P&L cells
- `src/components/depot-card.tsx` — marketValue, pnlPct spans
- `src/components/transaction-history.tsx` — qty, price, fees cells

**Confirmed bug — wrong Tailwind syntax:**
```tsx
// src/components/stock-fundamentals-card.tsx line 71 — WRONG:
<p className="text-sm font-medium font-[tabular-nums]">

// CORRECT form:
<p className="text-sm font-medium tabular-nums">
```

`font-[tabular-nums]` uses Tailwind's arbitrary font-family syntax — it sets `font-family: tabular-nums` which is not valid CSS and does nothing. The correct class is `tabular-nums` which sets `font-variant-numeric: tabular-nums`.

**Remaining audit scope for the plan:**
- Check `src/app/(app)/stocks/[ticker]/page.tsx` — appears in tabular-nums files list, verify all numeric cells covered
- Check `src/components/ui/chart.tsx` — appears in list, chart tooltip values if any are financial
- Check `src/components/depot-holdings-section.tsx` — not in the 11-file list, may pass through to holdings-table
- Check `src/app/(app)/` page files for any inline financial number display not going through a component

**Rule for audit:** Apply `tabular-nums` to any element displaying: currency amounts, percentages, ratios (P/E, P/B, D/E), share quantities, prices. Do NOT apply to: user names, ticker symbols, transaction counts, dates.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Name persistence | Custom name sync service | Fix `writePriceCache` update payload | One field in existing upsert |
| Axis sync | Separate state management | useMemo returning all derived values | Keeps all derived data in single memo |
| CSS tabular nums | Custom font-feature-settings | Tailwind `tabular-nums` class | Tailwind already configured, class works everywhere |

---

## Common Pitfalls

### Pitfall 1: Overwriting Good Names With null
**What goes wrong:** After fix, if Yahoo returns `name: null` for a ticker that previously had a name, `update: { name: null }` would erase the stored name.
**Why it happens:** `quote.name ?? undefined` guards against this — `undefined` tells Prisma to skip the field, `null` would overwrite.
**How to avoid:** Always use `quote.name ?? undefined` not `quote.name ?? null`.
**Warning signs:** Watchlist name column returns to "—" after a cache refresh for tickers where Yahoo can't resolve a name.

### Pitfall 2: Breaking the Existing cache.test.ts Assertion
**What goes wrong:** The test at `cache.test.ts:169-176` asserts `update: {}` — after the fix it will fail.
**Why it happens:** The test was written to match the bug.
**How to avoid:** Update the test to assert the new `update` payload includes `name` and `currency`. This is a required test update, not an optional one.
**Warning signs:** `npm test` fails after fixing cache.ts.

### Pitfall 3: DCF Key Props Causing Partial Re-renders
**What goes wrong:** Using float values as React `key` props can cause key collisions when two discount rate steps round to the same value.
**Why it happens:** `parseFloat((center + (i - steps) * stepSize).toFixed(4))` — floating point arithmetic can produce duplicates.
**How to avoid:** Use array index as key in table header/row mapping.
**Warning signs:** Columns appear out of order or merged after input change.

### Pitfall 4: font-[tabular-nums] Silently Does Nothing
**What goes wrong:** Numbers in fundamentals card appear misaligned — the class `font-[tabular-nums]` does not apply `font-variant-numeric: tabular-nums`.
**Why it happens:** Tailwind's `font-[...]` arbitrary value syntax sets `font-family`, not font-variant-numeric. The correct class is just `tabular-nums`.
**How to avoid:** Always use `tabular-nums` (Tailwind utility class), never `font-[tabular-nums]`.
**Warning signs:** Numbers in a column shift horizontally as values change width.

---

## Code Examples

### FIX-01: writePriceCache Fix
```typescript
// src/lib/stock/cache.ts — writePriceCache function
// Source: direct codebase inspection

export async function writePriceCache(
  ticker: string,
  quote: StockQuote
): Promise<void> {
  // Upsert parent Stock row — now writes name and currency from quote
  await prisma.stock.upsert({
    where: { ticker },
    create: {
      ticker,
      name: quote.name ?? undefined,      // undefined = skip (Prisma semantics)
      currency: quote.currency ?? undefined,
    },
    update: {
      name: quote.name ?? undefined,      // refresh on every cache write
      currency: quote.currency ?? undefined,
    },
  });
  // ... rest of function unchanged
}
```

### FIX-02: Unified useMemo for Sensitivity Axes + Matrix
```typescript
// src/components/dcf-calculator.tsx — replace lines 211-259
// Source: direct codebase inspection

const sensitivityData = useMemo(() => {
  if (inputs.baseFcf == null || inputs.sharesOutstanding == null) {
    return { matrix: null, discountRates: [], growthRates: [] };
  }

  const discountRates = generateAxis(inputs.discountRate, SENSITIVITY_STEPS, SENSITIVITY_STEP_SIZE);
  const growthRates = generateAxis(inputs.terminalGrowthRate, SENSITIVITY_STEPS, SENSITIVITY_STEP_SIZE);

  const matrix = growthRates.map((g) =>
    discountRates.map((d) => {
      const result = computeDcf({
        baseFcf: inputs.baseFcf!,
        sharesOutstanding: inputs.sharesOutstanding!,
        growthRate1: inputs.growthRate1,
        growthRate2: inputs.growthRate2,
        terminalGrowthRate: g,
        discountRate: d,
        stage1Years: inputs.stage1Years,
        stage2Years: inputs.stage2Years,
      });

      if (isDcfError(result)) {
        return { intrinsicValue: null, marginPct: null, isUndervalued: false };
      }

      const margin =
        currentPrice != null
          ? computeMarginOfSafety(result.intrinsicValuePerShare, currentPrice)
          : null;

      return {
        intrinsicValue: result.intrinsicValuePerShare,
        marginPct: margin?.marginPct ?? null,
        isUndervalued: currentPrice != null && result.intrinsicValuePerShare > currentPrice,
      };
    })
  );

  return { matrix, discountRates, growthRates };
}, [
  inputs.baseFcf,
  inputs.sharesOutstanding,
  inputs.discountRate,
  inputs.terminalGrowthRate,
  inputs.growthRate1,
  inputs.growthRate2,
  inputs.stage1Years,
  inputs.stage2Years,
  currentPrice,
]);

// Destructure for render:
const sensitivityMatrix = sensitivityData.matrix;
const sensitivityDiscountRates = sensitivityData.discountRates;
const sensitivityGrowthRates = sensitivityData.growthRates;
```

```tsx
// Table header — use index key to avoid float key collisions:
{sensitivityDiscountRates.map((d, i) => (
  <th key={i} className="border p-1.5 text-center text-muted-foreground font-normal bg-muted/30 tabular-nums">
    {(d * 100).toFixed(0)}%
  </th>
))}

// Table rows — use index key:
{sensitivityGrowthRates.map((g, gi) => (
  <tr key={gi}>
    ...
    {sensitivityMatrix[gi].map((cell, di) => (
      <td key={di} ...>
```

### FIX-03: tabular-nums Correction
```tsx
// src/components/stock-fundamentals-card.tsx line 71
// Source: direct codebase inspection

// BEFORE (broken — sets font-family not font-variant-numeric):
<p className="text-sm font-medium font-[tabular-nums]">

// AFTER (correct Tailwind utility class):
<p className="text-sm font-medium tabular-nums">
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Prisma `update: {}` (never refreshes Stock fields) | `update: { name, currency }` (refreshes from quote) | Phase 20 fix | Watchlist names populate correctly |
| Separate `const` declarations for sensitivity axes | Unified `useMemo` returning axes + matrix together | Phase 20 fix | Guaranteed sync, no theoretical desync path |
| `font-[tabular-nums]` (wrong Tailwind syntax) | `tabular-nums` (correct utility class) | Phase 20 fix | Numbers align properly in fundamentals card |

---

## Open Questions

1. **FIX-02: Is the accumulation bug reproducible consistently?**
   - What we know: The CONTEXT.md describes "accumulation of extra columns" when inputs change. The code analysis shows axes and matrix are always recomputed together with the same inputs.
   - What's unclear: Whether this is reproducible in the current codebase or was already partially fixed.
   - Recommendation: Plan should include a manual repro step before coding — if not reproducible, the useMemo consolidation is still a defensive improvement worth making.

2. **FIX-01: Should `writeFundamentalsCache` also write `name` to Stock?**
   - What we know: `writeFundamentalsCache` doesn't receive a name — `StockFundamentals` interface has no `name` field. The name comes from `StockQuote` (price provider), not fundamentals.
   - What's unclear: Whether there's a path where fundamentals are cached but price is never cached (and thus name is never written).
   - Recommendation: Fix is correct targeting `writePriceCache` only. If `warmTickerCache` is always called for new tickers (it is — see `watchlist/entries/route.ts`), price and fundamentals are always cached together.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest |
| Config file | `vitest.config.ts` |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FIX-01 | `writePriceCache` writes `name` and `currency` to Stock upsert | unit | `npm test -- cache` | ✅ (cache.test.ts — update existing test) |
| FIX-02 | Sensitivity table renders exactly 5 columns after input change | manual-only | n/a — requires browser interaction | N/A |
| FIX-03 | All financial cells have `tabular-nums` class | manual-only | n/a — visual/class inspection | N/A |

**FIX-02 manual-only justification:** Column accumulation is a rendering artifact requiring browser interaction (changing an input field) — not testable with unit tests against Prisma mocks.

**FIX-03 manual-only justification:** CSS class correctness requires visual inspection or a DOM-testing approach not currently in the test suite. The `font-[tabular-nums]` → `tabular-nums` correction in `stock-fundamentals-card.tsx` can be verified by code review.

### Sampling Rate
- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- The existing `cache.test.ts` test `'upserts Stock row first to satisfy FK constraint'` (line 163) asserts `update: {}`. This test must be **updated** (not created) as part of FIX-01 implementation. No new test files needed.

---

## Sources

### Primary (HIGH confidence)
- Direct source inspection: `src/lib/stock/cache.ts` — `writePriceCache` function, `writeFundamentalsCache` function
- Direct source inspection: `src/components/dcf-calculator.tsx` — lines 211-259, sensitivity table rendering
- Direct source inspection: `src/components/stock-fundamentals-card.tsx` — line 71, wrong Tailwind class
- Direct source inspection: `src/app/(app)/watchlist/page.tsx` — name data flow from DB to component
- Direct source inspection: `src/lib/stock/__tests__/cache.test.ts` — existing test assertions

### Secondary (MEDIUM confidence)
- Tailwind CSS documentation on `tabular-nums` class: sets `font-variant-numeric: tabular-nums` — verified by class name and standard Tailwind behavior
- React `key` prop docs: unique keys prevent incorrect DOM reuse — industry standard knowledge

### Tertiary (LOW confidence)
- None

---

## Metadata

**Confidence breakdown:**
- FIX-01 root cause: HIGH — confirmed by reading cache.ts, the upsert `update: {}` is unambiguous
- FIX-02 root cause: MEDIUM — code analysis suggests the arrays are in sync; actual accumulation bug may need manual repro to fully characterize
- FIX-03 root cause: HIGH — `font-[tabular-nums]` is provably wrong Tailwind syntax; audit scope is bounded

**Research date:** 2026-03-11
**Valid until:** 2026-04-11 (stable codebase, no external API dependencies for this phase)
