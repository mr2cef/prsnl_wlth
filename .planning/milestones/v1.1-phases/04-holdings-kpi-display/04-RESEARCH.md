# Phase 4: Holdings KPI Display — Research

**Researched:** 2026-02-25
**Domain:** Next.js RSC data fetching, Prisma batch query, TypeScript utility functions, shadcn/ui table extension
**Confidence:** HIGH

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| KPI-01 | User can see P/E, P/B, Dividend Yield, Debt/Equity, and EV/EBITDA per holding row, showing N/A (never 0) when data is unavailable | FundamentalsCache schema already has all 5 fields as `Decimal?`; batch Prisma query pattern identified; `formatKpi` utility design specified |
</phase_requirements>

---

## Summary

Phase 4 adds five fundamental KPI columns (P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA) to the existing holdings table in `/depots/[id]/page.tsx`. The FundamentalsCache table already exists in the Prisma schema and is populated by `getCachedFundamentals()` via the Phase 2 cache infrastructure. The implementation requires three coordinated changes: (1) a `formatKpi` utility function, (2) a Prisma batch query in the RSC page to load all fundamentals for held tickers at once, and (3) extending the `HoldingRow` interface and `HoldingsTable` component to display the new columns.

The key constraint is the RSC boundary: `Prisma.Decimal` objects cannot cross from Server Component to Client Component (this is a known project decision logged as `[03-03]`). The `FundamentalsCache` stores KPI values as `Decimal?` fields; these must be serialized to `string | null` before being passed as props. The `formatKpi(value: string | null, decimals?: number): string` utility handles null → "N/A" conversion and is the single render path for all KPI values across the app (holdings table, watchlist page in Phase 5, DCF page in Phase 6).

No new npm packages are required. The entire phase uses the existing stack: Prisma, Next.js RSC, TypeScript, and the existing shadcn Table component. The one performance consideration is the batch query: Prisma's `findMany` with `in: [tickers]` fetches all FundamentalsCache rows in a single SQL query, replacing the pattern of `Promise.all(tickers.map(getCachedFundamentals))` which would make N serial-or-parallel DB calls.

**Primary recommendation:** Add one `prisma.fundamentalsCache.findMany({ where: { ticker: { in: tickers } } })` call in the depot RSC page, create `src/lib/format-kpi.ts` with a `formatKpi` utility, then extend `HoldingRow` + `HoldingsTable` with the five KPI string fields.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Prisma (already installed) | ^7.4.1 | Batch read from FundamentalsCache | Already in codebase; `findMany` with `in` filter is the right pattern |
| Next.js (already installed) | 16.1.6 | RSC page fetches data server-side before render | Existing pattern in `/depots/[id]/page.tsx` |
| TypeScript (already installed) | ^5 | Type the new `HoldingRow` fields and `formatKpi` signature | Existing codebase language |
| shadcn Table (already installed) | latest | Extend existing table with new columns | Already used in `holdings-table.tsx` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Vitest (already installed) | ^4.0.18 | Unit test `formatKpi` utility | All pure utility functions get unit tests; this is a single-file pure function |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `findMany` batch query | `Promise.all(tickers.map(getCachedFundamentals))` | Batch is 1 DB roundtrip vs N; `getCachedFundamentals` also triggers cache refresh which is wrong here — we read-only from cache at render time |
| `string \| null` for KPI props | `number \| null` | `Decimal` cannot cross RSC boundary; serializing to string matches existing `HoldingRow` pattern |

**Installation:**
No new packages required.

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   └── format-kpi.ts           # NEW: formatKpi(value, decimals) utility
├── components/
│   └── holdings-table.tsx      # EXTEND: add 5 KPI columns to HoldingRow + table
└── app/(app)/depots/[id]/
    └── page.tsx                # EXTEND: batch-fetch FundamentalsCache, serialize to props
```

### Pattern 1: Batch Prisma Read in RSC Page

**What:** Single `prisma.fundamentalsCache.findMany` with `where: { ticker: { in: tickers } }` fetches all fundamentals for held tickers in one query. Build a `Map<string, FundamentalsCache>` for O(1) lookup per holding.

**When to use:** Any time you need cache data for a known set of tickers at render time. Never call `getCachedFundamentals` per-ticker during page render — that function also triggers cache refresh and makes N DB calls.

**Example:**
```typescript
// In /depots/[id]/page.tsx RSC (server-side)
// After computing holdingsMap and tickers array:

const fundamentalsRows = await prisma.fundamentalsCache.findMany({
  where: { ticker: { in: tickers } },
});
const fundamentalsMap = new Map(
  fundamentalsRows.map((row) => [row.ticker, row])
);
```

### Pattern 2: formatKpi Utility

**What:** A pure function that converts a serialized `string | null` KPI value to a display string. Returns `'N/A'` for null/undefined/empty. Applies `parseFloat` + `toFixed(decimals)` for valid numeric strings. Never returns `'0'` for null.

**When to use:** Every KPI value rendered anywhere in the app — holdings table, watchlist (Phase 5), DCF (Phase 6). Single path ensures consistent "N/A" behavior.

**Signature:**
```typescript
// src/lib/format-kpi.ts
/**
 * Format a KPI value for display.
 * - Returns 'N/A' when value is null, undefined, or not a valid number.
 * - Returns toFixed(decimals) for valid numbers.
 * - Never returns '0' for missing data.
 */
export function formatKpi(value: string | null | undefined, decimals = 2): string {
  if (value == null) return 'N/A';
  const num = parseFloat(value);
  if (!isFinite(num)) return 'N/A';
  return num.toFixed(decimals);
}
```

### Pattern 3: RSC Serialization of Decimal? Fields

**What:** `FundamentalsCache` Prisma model has fields typed as `Prisma.Decimal | null`. These cannot cross the RSC → Client Component boundary. Convert with `.toFixed()` or `.toString()` before including in `HoldingRow` props.

**When to use:** Any time Prisma Decimal data is passed as props to a `'use client'` component.

**Example:**
```typescript
// In the holdingsDisplay mapping in page.tsx:
const fundamentals = fundamentalsMap.get(h.ticker) ?? null;

return {
  ticker: h.ticker,
  // ... existing fields ...
  peRatio: fundamentals?.peRatio?.toFixed(2) ?? null,
  pbRatio: fundamentals?.pbRatio?.toFixed(2) ?? null,
  dividendYield: fundamentals?.dividendYield?.toFixed(4) ?? null,  // 4 decimals: 0.0123 = 1.23%
  debtEquity: fundamentals?.debtEquity?.toFixed(2) ?? null,
  evEbitda: fundamentals?.evEbitda?.toFixed(2) ?? null,
};
```

### Pattern 4: Extending HoldingRow Interface

**What:** Add the 5 KPI fields to the existing `HoldingRow` interface in `holdings-table.tsx` as `string | null`. All five must be optional in the sense that they can be `null` (ticker has no cache entry or the field is null in the cache).

**Example:**
```typescript
export interface HoldingRow {
  ticker: string;
  quantity: string;
  avgCost: string;
  totalCost: string;
  currentPrice: string | null;
  unrealizedPnl: string | null;
  unrealizedPnlPct: string | null;
  currency: string;
  // KPI fields — null means no data available
  peRatio: string | null;
  pbRatio: string | null;
  dividendYield: string | null;
  debtEquity: string | null;
  evEbitda: string | null;
}
```

### Pattern 5: Dividend Yield Display Convention

**What:** Yahoo Finance returns `dividendYield` as a decimal fraction (e.g., `0.0123` = 1.23%). The display should show it as a percentage with a `%` suffix.

**When to use:** Whenever `dividendYield` from `FundamentalsCache` is displayed. This is distinct from the other KPI fields which are already in display-ready ratio form.

**Example:**
```typescript
// In HoldingsTable rendering:
// dividendYield is stored as e.g. "0.0123" (fraction from yahoo)
// Display: formatKpi converts to "0.01" at 2 decimals — BUT for yield we want percentage
// Strategy: serialize as 4 decimal places, then multiply × 100 in formatKpi or in display

// Recommended: serialize dividendYield with extra precision, display as percentage
// In page.tsx serialization:
dividendYield: fundamentals?.dividendYield?.toFixed(6) ?? null,
// In HoldingsTable rendering:
{row.dividendYield !== null
  ? `${(parseFloat(row.dividendYield) * 100).toFixed(2)}%`
  : <span className="text-muted-foreground">N/A</span>}
```

### Anti-Patterns to Avoid

- **Calling `getCachedFundamentals` per ticker at render time:** This function triggers stale-check + potential API calls. At holdings table render time, read directly from DB with `findMany`. Cache refresh is the job of the background job, not the page render path.
- **Displaying 0 instead of N/A:** A `peRatio` of `null` in the DB means "no data", not "zero P/E". Must use `formatKpi` which returns `'N/A'` for null. Never use `value ?? 0`.
- **Not serializing Decimal before RSC boundary:** Passing `Prisma.Decimal` to a `'use client'` component silently drops or breaks the value. Known project issue `[03-03]`.
- **Fetching fundamentals serially with Promise.all per-ticker:** `Promise.all(tickers.map(...))` still makes N concurrent DB queries. Use one `findMany` instead.
- **Showing `dividendYield` as a raw fraction:** 0.0123 is not 0.01% — it is 1.23%. Must multiply × 100 when displaying.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Null-safe KPI formatting | Custom null-check per column in JSX | `formatKpi(value, decimals)` utility | 5 columns × 3 pages = 15 render sites; central utility ensures consistent N/A behavior |
| Batch DB read | N individual `findUnique` calls | `prisma.fundamentalsCache.findMany({ where: { ticker: { in: tickers } } })` | Single SQL query; Prisma handles the IN clause correctly |
| Decimal serialization | Manual `.toString()` scattered | `.toFixed(n) ?? null` at the RSC serialization step | Matches existing `HoldingRow` pattern; decimal precision is deliberate |

**Key insight:** The `formatKpi` utility is worth creating now because it will be called from at least 3 pages in v1.1 (holdings, watchlist, DCF). A one-liner utility with a unit test prevents 15 copy-paste null-checks from diverging.

---

## Common Pitfalls

### Pitfall 1: dividendYield Fraction vs Percentage

**What goes wrong:** Developer sees `dividendYield = 0.023` in DB and displays it as "0.02%" instead of "2.30%".
**Why it happens:** Yahoo Finance returns yield as a decimal fraction (0.023 = 2.3%). The raw value in FundamentalsCache is stored as-is.
**How to avoid:** At display time, multiply by 100. Either handle in `HoldingsTable` JSX specifically for the yield column, or create a separate `formatYield` helper (or pass `isPercent` flag to `formatKpi`).
**Warning signs:** Displayed yield values look 100x too small compared to known stock yields (e.g., Allianz ALV.DE yield ~4% showing as "0.04").

### Pitfall 2: Decimal Cannot Cross RSC Boundary

**What goes wrong:** Pass `row.peRatio` (a `Prisma.Decimal | null`) as a prop to `HoldingsTable` — runtime error or silently undefined value.
**Why it happens:** Next.js RSC serialization does not know how to serialize Prisma Decimal objects.
**How to avoid:** Always call `.toFixed(n) ?? null` before including in the props object. This is documented in project decision `[03-03]`.
**Warning signs:** KPI columns show as blank or undefined in browser even though DB has values.

### Pitfall 3: Using getCachedFundamentals in Page Render

**What goes wrong:** `await Promise.all(tickers.map(t => getCachedFundamentals(t)))` triggers staleness checks and potential Yahoo/Finnhub API calls on every page load.
**Why it happens:** `getCachedFundamentals` in `service.ts` is a cache-refresh function, not a cache-read function.
**How to avoid:** Read directly from `prisma.fundamentalsCache.findMany` in the depot page. The background job (`refresh-stock-cache.ts`) is responsible for keeping the cache fresh.
**Warning signs:** Holdings page is slow (API calls on render) or throws intermittently (provider failures at render time).

### Pitfall 4: Table Becomes Too Wide on Mobile

**What goes wrong:** Adding 5 new columns to an already 6-column table creates horizontal overflow on mobile.
**Why it happens:** The table component is not horizontally scrollable by default.
**How to avoid:** Wrap the `<Table>` in an `overflow-x-auto` container (already the case or easy to add). Consider using abbreviated column headers: "P/E", "P/B", "Div Yield", "D/E", "EV/EBITDA".
**Warning signs:** Layout breaks on 375px viewport.

### Pitfall 5: FundamentalsCache Row Missing for a Ticker

**What goes wrong:** A ticker has transactions (thus appears in holdings) but has no FundamentalsCache entry yet — e.g., the cache job has not run since the transaction was added.
**Why it happens:** FundamentalsCache is populated on-demand or by background job; a brand-new ticker may not have a cache entry.
**How to avoid:** `fundamentalsMap.get(h.ticker) ?? null` — when null, all 5 KPI fields serialize to `null`, and `formatKpi` displays "N/A". This is the correct graceful degradation.
**Warning signs:** Any code path that assumes `fundamentalsMap.get(ticker)` is always non-null.

---

## Code Examples

### Complete RSC Page Extension (Key Additions to page.tsx)

```typescript
// Source: derived from existing pattern in src/app/(app)/depots/[id]/page.tsx

// After computing tickers:
const fundamentalsRows = await prisma.fundamentalsCache.findMany({
  where: { ticker: { in: tickers } },
  select: {
    ticker: true,
    peRatio: true,
    pbRatio: true,
    dividendYield: true,
    debtEquity: true,
    evEbitda: true,
  },
});
const fundamentalsMap = new Map(
  fundamentalsRows.map((row) => [row.ticker, row])
);

// In holdingsDisplay mapping:
const fundamentals = fundamentalsMap.get(h.ticker) ?? null;
return {
  ticker: h.ticker,
  // ... existing fields ...
  peRatio: fundamentals?.peRatio?.toFixed(2) ?? null,
  pbRatio: fundamentals?.pbRatio?.toFixed(2) ?? null,
  dividendYield: fundamentals?.dividendYield?.toFixed(6) ?? null,
  debtEquity: fundamentals?.debtEquity?.toFixed(2) ?? null,
  evEbitda: fundamentals?.evEbitda?.toFixed(2) ?? null,
};
```

### formatKpi Utility

```typescript
// src/lib/format-kpi.ts
/**
 * Format a KPI value for display.
 * - Returns 'N/A' when value is null, undefined, or not a finite number.
 * - Returns num.toFixed(decimals) for valid numbers.
 *
 * Used by: HoldingsTable, Watchlist (Phase 5), DCF page (Phase 6).
 */
export function formatKpi(value: string | null | undefined, decimals = 2): string {
  if (value == null) return 'N/A';
  const num = parseFloat(value);
  if (!isFinite(num)) return 'N/A';
  return num.toFixed(decimals);
}
```

### formatKpi Unit Test

```typescript
// src/lib/__tests__/format-kpi.test.ts
import { describe, it, expect } from 'vitest';
import { formatKpi } from '@/lib/format-kpi';

describe('formatKpi', () => {
  it('returns N/A for null', () => expect(formatKpi(null)).toBe('N/A'));
  it('returns N/A for undefined', () => expect(formatKpi(undefined)).toBe('N/A'));
  it('returns N/A for NaN string', () => expect(formatKpi('abc')).toBe('N/A'));
  it('formats to 2 decimal places by default', () => expect(formatKpi('28.5')).toBe('28.50'));
  it('respects custom decimals', () => expect(formatKpi('0.023', 4)).toBe('0.0230'));
  it('never returns 0 for null', () => expect(formatKpi(null)).not.toBe('0'));
});
```

### HoldingsTable KPI Column Rendering

```typescript
// In HoldingsTable JSX — new header cells:
<TableHead className="text-right">P/E</TableHead>
<TableHead className="text-right">P/B</TableHead>
<TableHead className="text-right">Div Yield</TableHead>
<TableHead className="text-right">D/E</TableHead>
<TableHead className="text-right">EV/EBITDA</TableHead>

// In TableRow mapping — new data cells:
<TableCell className="text-right text-muted-foreground text-sm">
  {formatKpi(row.peRatio)}
</TableCell>
<TableCell className="text-right text-muted-foreground text-sm">
  {formatKpi(row.pbRatio)}
</TableCell>
<TableCell className="text-right text-muted-foreground text-sm">
  {row.dividendYield !== null
    ? `${(parseFloat(row.dividendYield) * 100).toFixed(2)}%`
    : 'N/A'}
</TableCell>
<TableCell className="text-right text-muted-foreground text-sm">
  {formatKpi(row.debtEquity)}
</TableCell>
<TableCell className="text-right text-muted-foreground text-sm">
  {formatKpi(row.evEbitda)}
</TableCell>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Per-ticker getCachedFundamentals at render | Batch `findMany` with `in` filter | Phase 4 design | Single DB roundtrip instead of N |
| Inline null-check `?? 'N/A'` per column | `formatKpi` utility | Phase 4 design | Single path reused across 3+ pages in v1.1 |

**Deprecated/outdated:**
- None — this is a greenfield addition on top of existing infrastructure.

---

## Open Questions

1. **Scroll behavior on mobile with 11-column table**
   - What we know: The existing table has 6 columns and wraps in `<div className="space-y-2">` which may not scroll horizontally.
   - What's unclear: Whether the current table container already has overflow-x-auto applied at a higher level.
   - Recommendation: Check `holdings-table.tsx` during implementation; add `overflow-x-auto` wrapper to the `<Table>` if not present. The CASH row must also span all 11 columns (currently `colSpan` is not used — just empty cells — which is fine).

2. **CASH row handling with new KPI columns**
   - What we know: The CASH row in `HoldingsTable` uses `—` for quantity/avgCost and empty cells elsewhere. With 5 new columns it needs 5 more cells showing `—`.
   - What's unclear: Nothing — implementation is straightforward.
   - Recommendation: Add 5 `<TableCell className="text-muted-foreground">—</TableCell>` cells to the CASH row.

---

## Sources

### Primary (HIGH confidence)
- Codebase direct inspection — `src/components/holdings-table.tsx`, `src/app/(app)/depots/[id]/page.tsx`, `src/lib/stock/service.ts`, `src/lib/stock/cache.ts`, `prisma/schema.prisma`
- Project STATE.md decision `[03-03]`: "HoldingRow props are all strings — Decimal objects cannot cross RSC boundary"
- Project STATE.md decision `[v1.1 research]`: "formatKpi(value, decimals) must return 'N/A' for null — never 0; test with ALV.DE and 7203.T"
- Project STATE.md decision `[v1.1 research]`: "Watchlist page must batch-read all FundamentalsCache rows in one Prisma query — no per-entry API calls at render time" (applies identically to holdings)

### Secondary (MEDIUM confidence)
- Yahoo Finance v3 (`yahoo-provider.ts`) confirmed: `dividendYield` sourced from `summaryDetail.dividendYield` — known to be a decimal fraction (0.023 = 2.3%) based on Yahoo Finance API behavior and existing code inspection.

### Tertiary (LOW confidence)
- Mobile overflow behavior of current Table container — not tested, inferred from DOM structure.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already in codebase, patterns verified by direct code inspection
- Architecture: HIGH — batch query + serialization patterns are exact analogs of existing code in `page.tsx`
- Pitfalls: HIGH — RSC boundary issue and dividendYield fraction are verified from existing code and STATE.md decisions

**Research date:** 2026-02-25
**Valid until:** 2026-03-27 (30 days — stable stack)
