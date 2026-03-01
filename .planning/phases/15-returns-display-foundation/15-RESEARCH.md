# Phase 15: Returns & Display Foundation - Research

**Researched:** 2026-03-01
**Domain:** Number formatting, total return calculation, UI polish
**Confidence:** HIGH

## Summary

Phase 15 touches four distinct areas: (1) a shared number/currency formatting utility, (2) total return calculation including dividends, (3) minor responsive UI fixes, and (4) dead code cleanup. The codebase currently has `formatCurrency()` and `formatPercent()` duplicated across at least 3 components (depot-card.tsx, depot-kpi-cards.tsx, portfolio-kpi-cards.tsx), all using `Intl.NumberFormat("de-DE")` with hardcoded locale. The `formatKpi()` in `src/lib/format-kpi.ts` returns raw `toFixed()` strings without thousand separators.

For total return, DIVIDEND transactions already exist in the schema with `price` storing the dividend amount. The `computeHoldings()` function in `src/lib/holdings.ts` currently ignores DIVIDEND types. The server-side depot page (`src/app/(app)/depots/[id]/page.tsx`) computes `unrealizedPnl` as `(currentPrice - avgCost) * quantity` — dividends are not included.

**Primary recommendation:** Build `formatNumber()` and `formatCurrency()` in `src/lib/format.ts`, then sweep all 15 files that use `toFixed`/`Intl.NumberFormat`/`formatKpi` to use the new utility. Compute dividends-received per ticker server-side and pass through the RSC boundary alongside existing holding data.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **Compact threshold at 10,000**: Numbers below 10k show full precision with thousand separators (1,234.56). Numbers at 10k+ use compact notation (12.5k, 1.2M)
- **Locale: en-US** — comma as thousands separator, period as decimal (1,234.56)
- **1 decimal place for compact**: 12.5k not 12.53k or 13k
- **Currency as suffix**: 12.5k€, 1.2M$ — not prefix
- **Currency always shown**: Both full numbers (1,234.56€) and compact (12.5k€) include the currency symbol
- **Input fields**: Show thousand separators for readability when entering numbers
- **Shared utility**: Build `formatNumber()` and `formatCurrency()` in a shared location. Replace all duplicated `formatCurrency`/`formatPercent` functions across depot-card.tsx, depot-kpi-cards.tsx, portfolio-kpi-cards.tsx, etc. Replace all raw `toFixed()` calls. Update `formatKpi` in format-kpi.ts.
- **Replace P&L % with Total Return %**: Existing P&L % column in holdings table becomes Total Return % (capital gain + dividends received). No new column — swap in place.
- **Include dividends in absolute P&L too**: Unrealized P&L column becomes total P&L: `(marketValue - totalCost + dividendsReceived)`. Both columns tell the same story.
- **Rename labels to "Total Return"**: Column header says "Total Return" (not "P&L %"). KPI card label says "Total Return" (not "Return %"). Clear signal that dividends are included.
- **KPI cards include dividends**: Depot KPI cards (Gain/Loss, Return %) include dividend income. Consistent with holdings table.
- **Formula**: `totalReturn = (marketValue - totalCost + dividendsReceived) / totalCost × 100`
- **No schema change**: DIVIDEND transactions already exist; sum `price` field where `type === 'DIVIDEND'` and ticker matches.

### Claude's Discretion
- **Shared/Public Depot Visuals**: Choose appropriate visual treatment (badge, border tint, or background) to distinguish shared/public depots from owned private ones. DepotCard already receives `isPublic` and `isShared` props.
- **Bulk Dialog Sizing**: Apply `sm:max-w-4xl` or similar to bulk entry dialog. Hide bulk entry + import CSV buttons on mobile with `hidden sm:flex`. Straightforward responsive fix.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| RETN-01 | Holdings P&L includes dividend income in total return calculation | Sum DIVIDEND transactions per ticker server-side; add `dividendsReceived` to HoldingRow interface; modify unrealizedPnl formula |
| RETN-02 | Holdings table and depot KPI cards display total return % alongside unrealised P&L % | Swap P&L % column for Total Return %; update DepotKpiCards to include dividends in gain/loss |
| PLSH-01 | Compact number notation (k/M suffixes) for all displayed financial numbers | New `formatNumber()`/`formatCurrency()` in src/lib/format.ts with compact threshold at 10k |
| PLSH-02 | Thousand separators shown in number input fields for readability | Custom controlled input that formats display value with commas while keeping raw numeric value |
| PLSH-03 | Bulk entry dialog uses wider layout on desktop; bulk buttons hidden on mobile | Add `sm:max-w-4xl` to DialogContent; wrap bulk buttons in `hidden sm:flex` |
| PLSH-04 | Shared/public depots visually distinguished | Add border-left tint or subtle background to DepotCard when `isShared` or `isPublic` and `!isOwner` |
| HSKP-01 | Dead code deleted (watchlist-actions.tsx) | File confirmed present, export not imported anywhere — safe to delete |
| HSKP-02 | Database migration step added to initial setup documentation | README.md has no migration docs; add `npx prisma migrate deploy` step |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Intl.NumberFormat | Built-in | Number formatting with locale support | Browser-native, zero dependency, handles compact notation |
| Prisma Decimal | 7.4.1 | Precise financial arithmetic | Already used throughout; DIVIDEND price field is Decimal |
| React Hook Form | 5.x | Form state management | Already used in bulk-transaction-form.tsx |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| date-fns | 4.1.0 | Date formatting | Already in project, used for date display |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Custom compact notation | Intl.NumberFormat compact | Intl compact-display gives "10K" not "10k", and locale-dependent currency placement — custom function gives exact control over suffix style (12.5k€) |

**Installation:**
No new packages needed — all functionality achievable with built-in `Intl.NumberFormat` and existing stack.

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   ├── format.ts          # NEW: formatNumber(), formatCurrency(), formatPercent()
│   ├── format-kpi.ts      # UPDATE: delegate to format.ts
│   └── holdings.ts        # UPDATE: add computeDividendsReceived()
├── components/
│   ├── holdings-table.tsx  # UPDATE: use format.ts, add totalReturn fields
│   ├── depot-kpi-cards.tsx # UPDATE: use format.ts, include dividends
│   └── ...                 # UPDATE: all components switch to shared formatters
└── app/(app)/depots/[id]/
    └── page.tsx            # UPDATE: compute dividendsReceived per holding
```

### Pattern 1: Shared Formatter with Compact Notation
**What:** A utility that handles both full precision and compact notation based on magnitude
**When to use:** Every financial number display in the app
**Example:**
```typescript
// src/lib/format.ts
export function formatNumber(value: number, decimals = 2): string {
  if (!isFinite(value)) return 'N/A';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return (value / 1_000_000).toFixed(1) + 'M';
  }
  if (abs >= 10_000) {
    return (value / 1_000).toFixed(1) + 'k';
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrency(value: number, currency: string, decimals = 2): string {
  const formatted = formatNumber(value, decimals);
  if (formatted === 'N/A') return formatted;
  const symbol = currencySymbol(currency);
  return formatted + symbol;
}
```

### Pattern 2: Dividend Aggregation Server-Side
**What:** Sum DIVIDEND transactions per ticker in the depot page server component
**When to use:** When computing total return per holding
**Example:**
```typescript
// In depot page server component
const dividendsByTicker = new Map<string, number>();
for (const txn of transactions) {
  if (txn.type === 'DIVIDEND' && txn.ticker) {
    const current = dividendsByTicker.get(txn.ticker) ?? 0;
    dividendsByTicker.set(txn.ticker, current + txn.price.toNumber());
  }
}
```

### Pattern 3: Currency Symbol Mapping
**What:** Map ISO currency code to symbol for suffix display
**When to use:** formatCurrency needs to append symbol, not use Intl currency style
**Example:**
```typescript
function currencySymbol(code: string): string {
  // Intl can extract just the symbol
  const parts = new Intl.NumberFormat('en-US', { style: 'currency', currency: code })
    .formatToParts(0);
  return parts.find(p => p.type === 'currency')?.value ?? code;
}
```

### Anti-Patterns to Avoid
- **Using `Intl.NumberFormat` compact-display directly:** It produces "10K" (uppercase) and places currency according to locale rules (€10K not 10K€). The user wants lowercase k/M and currency as suffix.
- **Formatting in server components with toFixed():** Server-side serialization should remain as raw toFixed() strings for the RSC boundary; formatting happens in display components only.
- **Mixing de-DE and en-US locales:** Currently code uses de-DE (dot as thousands separator). The user explicitly chose en-US (comma as thousands separator). Switch ALL instances.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Currency symbol extraction | Hardcoded symbol map | `Intl.NumberFormat.formatToParts()` | Handles all ISO 4217 codes correctly |
| Thousand separators | Regex-based insertion | `Intl.NumberFormat('en-US')` | Edge cases with negative numbers, decimals |

**Key insight:** The compact notation (k/M) must be custom since Intl's compact-display doesn't match the desired output format. But the base thousand-separator formatting should use Intl.

## Common Pitfalls

### Pitfall 1: RSC Boundary Serialization
**What goes wrong:** Trying to pass formatted strings from server → client means reformatting in client components is impossible
**Why it happens:** Server components serialize Decimal to string with toFixed(); if you format there, client can't reformat for different contexts
**How to avoid:** Keep server serialization as raw numbers/strings. Format ONLY in display components.
**Warning signs:** formatCurrency() calls in server component files

### Pitfall 2: NaN/Infinity in Compact Notation
**What goes wrong:** Division by zero or null values produce NaN/Infinity which then shows as "NaNk€"
**Why it happens:** Holdings with zero totalCost, or missing price data
**How to avoid:** Guard all formatNumber calls: if not isFinite(value), return 'N/A'
**Warning signs:** "NaN" or "Infinity" appearing in formatted output

### Pitfall 3: Input Field Formatting Conflicts with Form Validation
**What goes wrong:** Adding thousand separators to input fields means the raw value becomes "1,234" not "1234", breaking parseFloat
**Why it happens:** Form stores the displayed string, not the numeric value
**How to avoid:** Use controlled input: display formatted value, store raw numeric value separately. On focus, show raw value; on blur, show formatted value.
**Warning signs:** NaN errors on form submission, "1,234" parsed as "1"

### Pitfall 4: Dividend Ticker Matching for Cash Dividends
**What goes wrong:** Some DIVIDEND transactions might have null ticker (legacy or manual cash dividends)
**Why it happens:** Schema allows `ticker` to be null for DIVIDEND type
**How to avoid:** Only sum dividends where `txn.ticker !== null` and matches the holding ticker
**Warning signs:** Dividend totals being double-counted or missing

### Pitfall 5: Stale Data on HoldingRow Interface Change
**What goes wrong:** Adding `dividendsReceived` and `totalReturnPct` to HoldingRow but forgetting to update all call sites
**Why it happens:** Interface changes don't cause errors if new fields are optional
**How to avoid:** Make new fields required (not optional) — TypeScript will flag all missing call sites
**Warning signs:** undefined values in holdings table rows

## Code Examples

### Formatter Utility (src/lib/format.ts)
```typescript
const COMPACT_THRESHOLD = 10_000;

export function formatNumber(value: number, decimals = 2): string {
  if (!isFinite(value)) return 'N/A';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return (value / 1_000_000).toFixed(1) + 'M';
  }
  if (abs >= COMPACT_THRESHOLD) {
    return (value / 1_000).toFixed(1) + 'k';
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

function getCurrencySymbol(code: string): string {
  const parts = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: code,
  }).formatToParts(0);
  return parts.find(p => p.type === 'currency')?.value ?? code;
}

export function formatCurrency(value: number, currency: string, decimals = 2): string {
  const num = formatNumber(value, decimals);
  if (num === 'N/A') return num;
  return num + getCurrencySymbol(currency);
}

export function formatPercent(value: number, decimals = 2): string {
  if (!isFinite(value)) return 'N/A';
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}
```

### Total Return Computation
```typescript
// In depot page.tsx server component:
// After computing holdings, sum dividends per ticker
const dividendsByTicker = new Map<string, Prisma.Decimal>();
for (const txn of transactions) {
  if (txn.type === 'DIVIDEND' && txn.ticker != null) {
    const prev = dividendsByTicker.get(txn.ticker) ?? new Prisma.Decimal(0);
    dividendsByTicker.set(txn.ticker, prev.plus(txn.price));
  }
}

// In holdingsDisplay map:
const dividendsReceived = dividendsByTicker.get(h.ticker) ?? new Prisma.Decimal(0);
const totalPnl = unrealizedPnl != null
  ? unrealizedPnl.plus(dividendsReceived)
  : null;
const totalReturnPct = totalPnl && !h.totalCost.isZero()
  ? totalPnl.dividedBy(h.totalCost).times(100)
  : null;
```

### Formatted Number Input Component
```typescript
// Controlled input that shows formatted display value
function NumericInput({ value, onChange, currency }: Props) {
  const [focused, setFocused] = useState(false);
  const displayValue = focused
    ? value  // raw number while editing
    : value ? formatNumber(parseFloat(value)) : '';

  return (
    <Input
      value={displayValue}
      onChange={e => onChange(e.target.value.replace(/[^0-9.-]/g, ''))}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  );
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `Intl.NumberFormat("de-DE")` | `Intl.NumberFormat("en-US")` | This phase | All number displays switch to comma=thousands, period=decimal |
| Per-component `formatCurrency()` | Shared `src/lib/format.ts` | This phase | Single source of truth for all formatting |
| Unrealized P&L only | Total Return (incl. dividends) | This phase | More accurate picture of investment performance |

## Open Questions

1. **Portfolio-level total return with dividends**
   - What we know: Depot KPI cards use ChartPoint[] data from performance chart. The performance chart computes marketValue and investedCapital but does NOT include dividends received.
   - What's unclear: Should portfolio-level KPI cards also include dividend income in their return calculation? The `DepotKpiCards` component reads `ChartPoint[]` which doesn't have dividend data.
   - Recommendation: Yes, include. Compute total dividends for the depot (sum all DIVIDEND transactions) and add to the gain/loss and return calculations in DepotKpiCards. This may mean passing a `totalDividends` prop alongside the chart data.

2. **Portfolio dashboard KPI cards (portfolio-kpi-cards.tsx)**
   - What we know: These aggregate across depots and show Total P&L and Total Return. The data comes from the portfolio dashboard page which sums depot-level values.
   - What's unclear: Whether the portfolio aggregation should also include dividends (requires summing dividends across all depots).
   - Recommendation: Yes, for consistency. The portfolio page already computes per-depot totals — extend to include dividends.

## Sources

### Primary (HIGH confidence)
- Codebase inspection: `src/lib/holdings.ts`, `src/lib/format-kpi.ts`, `src/components/holdings-table.tsx`, `src/components/depot-kpi-cards.tsx`, `src/components/portfolio-kpi-cards.tsx`, `src/components/depot-card.tsx`
- Codebase inspection: `src/app/(app)/depots/[id]/page.tsx` (server component with full holding computation)
- Codebase inspection: `prisma/schema.prisma` (Transaction model with DIVIDEND type)
- MDN `Intl.NumberFormat` — formatToParts for currency symbol extraction

### Secondary (MEDIUM confidence)
- Codebase inspection: `src/components/watchlist-actions.tsx` — confirmed dead code (export not imported anywhere)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - all built-in APIs, no new dependencies
- Architecture: HIGH - clear pattern from existing codebase structure
- Pitfalls: HIGH - identified from actual code patterns in the codebase

**Research date:** 2026-03-01
**Valid until:** 2026-04-01
