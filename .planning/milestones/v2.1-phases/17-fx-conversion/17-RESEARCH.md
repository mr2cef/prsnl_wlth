# Phase 17: FX Conversion - Research

**Researched:** 2026-03-01
**Domain:** FX rate caching, multicurrency display, Yahoo Finance FX tickers
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Converted value display**
- Dual-currency display: converted value (depot base currency) is primary/prominent, native currency value shown below in smaller muted text
- Only market value and P&L columns get dual-currency treatment — per-share price and avg cost stay in native currency
- When stock currency matches depot base currency, hide the secondary line (no redundant 1:1 display)

**Dashboard consolidation**
- Each depot shows a single unified total in its base currency — all holdings converted and summed into one number
- Multiple depots with different base currencies remain grouped by their base currency (no cross-currency grand total)
- Performance chart stays in native currencies — only current KPI totals and holdings table get FX conversion (no historical FX conversion)
- Donut chart (portfolio allocation) uses FX-converted values so slices reflect true allocation weight in depot base currency

**P&L and FX gains**
- Simple conversion at today's FX rate — no separation of stock gain vs FX gain
- P&L percentage calculated in native currency (reflects pure stock performance), then absolute P&L amount is converted for display
- Dividends received in foreign currency are converted to depot base currency when shown in P&L totals
- Cash balance always shown in depot base currency (uses transaction fxRate already stored)

**FX rate transparency**
- Tooltip on converted values showing the applied rate (e.g. "1 USD = 0.92 EUR")
- Subtle muted timestamp near holdings header: "FX rates as of 14:30"
- Always show currency symbol/code next to every monetary value — no ambiguity

**FX rate failure handling**
- When FX rates can't be fetched: fall back to showing native currency values with a small banner "FX rates unavailable — showing native currencies"
- No stale rate usage — either current or native-only

### Claude's Discretion
- FxRateCache schema design and TTL implementation
- Yahoo Finance FX pair ticker format (e.g. EURUSD=X)
- Exact tooltip and timestamp styling
- How to structure the FX conversion utility functions
- Cache warming strategy

### Deferred Ideas (OUT OF SCOPE)
- Historical FX conversion for performance charts (converting each data point at that day's rate)
- Cross-currency grand total (portfolio-level currency with all depots converted)
- FX gain/loss breakdown as separate P&L line item
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| FX-01 | Each holding's current market value is converted to the depot's base currency using live FX rates | FxRateCache + `convertAmount()` utility; applied in depot page RSC when `stock.currency != depot.currency` |
| FX-02 | Portfolio dashboard shows unified totals per depot base currency (across holdings with different stock currencies) | Dashboard aggregation already groups by `depot.currency`; replace per-currency buckets with FX-converted sums |
| FX-03 | FX rates cached in FxRateCache model with same TTL as stock quotes; fetched via Yahoo Finance FX pairs | New Prisma model `FxRateCache`; Yahoo `yf.quote('EURUSD=X')` confirmed working; 24h TTL mirroring PriceCache |
</phase_requirements>

## Summary

Phase 17 adds FX conversion so multicurrency depots display all holdings and totals in the depot's base currency. The implementation has three distinct layers: (1) data — a new `FxRateCache` Prisma model with 24h TTL, fetched via `yf.quote('EURUSD=X')`; (2) service — a `getCachedFxRate(from, to)` function mirroring the existing `getCachedQuoteSWR` SWR pattern; and (3) display — dual-currency rows in `HoldingsTable` and a unified total in `DepotKpiCards` and `PortfolioKpiCards`.

Yahoo Finance FX tickers have been **live-tested** against the project's current yahoo-finance2 v3.13.0 instance. The pattern `FROM+TO+'=X'` (e.g. `EURUSD=X`, `USDEUR=X`, `GBPEUR=X`) returns a quote with `regularMarketPrice` and `currency` fields. All three tested pairs returned correct live rates, confirming HIGH confidence in this approach.

The codebase is well-structured for this addition. The depot page RSC already has all holdings with their `currency` field (from `quoteMap`) and the depot's `depotCurrency`. The dashboard already groups depots by `depot.currency`. The main work is: schema migration → FX service layer → conversion utility functions → UI changes in three components (HoldingsTable, DepotKpiCards, PortfolioKpiCards) plus the two RSC pages that prepare their data.

**Primary recommendation:** Build in three sequential plans — (1) FxRateCache schema + service layer, (2) depot holdings page FX conversion, (3) dashboard consolidation + allocation chart FX weighting.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| yahoo-finance2 | ^3.13.0 (already installed) | FX pair quote fetching via `yf.quote('EURUSD=X')` | Already used for stock quotes; FX pairs use same API surface |
| Prisma | ^7.4.1 (already installed) | FxRateCache model with upsert/query | All cache tables use Prisma; consistent pattern |
| next/server `after()` | Next.js 16 (already installed) | Background cache refresh (SWR pattern) | Already used in `getCachedQuoteSWR`; safe for RSC render paths |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Prisma.Decimal | (already installed) | FX rate storage — avoid floating-point rounding | Consistent with all other monetary fields in the schema |
| Recharts Tooltip | (already installed) | FX rate tooltip on converted values | Already used in PortfolioAllocationChart |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Yahoo FX pairs | Open Exchange Rates API | Yahoo is free, already integrated; Open Exchange Rates requires API key and new dependency |
| FxRateCache Prisma model | Store rates in-memory / Redis | Prisma is the project's only persistence layer; in-memory loses rates on restart |
| Prisma.Decimal for rate | float/number | Decimal avoids 0.1+0.2 floating-point errors in financial conversions |

**Installation:** No new packages needed — yahoo-finance2 and Prisma are already installed.

## Architecture Patterns

### Recommended Project Structure
```
src/
├── lib/
│   └── stock/
│       ├── fx-cache.ts         # FxRateCache read/write/stale helpers (mirrors cache.ts)
│       └── fx-service.ts       # getCachedFxRate() SWR service (mirrors service.ts)
├── lib/
│   └── fx.ts                   # convertAmount(amount, fromCurrency, toCurrency, rates) pure utility
prisma/
└── schema.prisma               # Add FxRateCache model
prisma/
└── migrations/
    └── YYYYMMDDHHMMSS_add_fx_rate_cache/
        └── migration.sql
```

### Pattern 1: FxRateCache Prisma Model Design

**What:** A flat table keyed on `(fromCurrency, toCurrency)` storing the latest FX rate with a `fetchedAt` timestamp for TTL checks. Mirrors `FundamentalsCache` (single "latest" record per key, TTL via `fetchedAt`).

**Recommended schema:**
```prisma
model FxRateCache {
  fromCurrency String
  toCurrency   String
  rate         Decimal
  fetchedAt    DateTime

  @@id([fromCurrency, toCurrency])
  @@index([fromCurrency, toCurrency])
}
```

**Design notes:**
- No FK to Stock — FX pairs are currency-level, not stock-level
- Composite PK `[fromCurrency, toCurrency]` — direct lookup, no ambiguity
- `fetchedAt` for TTL (same pattern as `FundamentalsCache.fetchedAt`)
- TTL: 24h (same as PriceCache) — user decisions say "same TTL as stock quotes"

### Pattern 2: Yahoo Finance FX Ticker Format

**What:** Yahoo uses `{FROM}{TO}=X` format. Confirmed working via live test.

**Verified examples (live-tested 2026-03-01):**
```
EURUSD=X  →  regularMarketPrice: 1.1824523, currency: "USD"
USDEUR=X  →  regularMarketPrice: 0.8457,    currency: "EUR"
GBPEUR=X  →  regularMarketPrice: 1.1464,    currency: "EUR"
```

**Key observation:** The returned `currency` field reflects the `toCurrency` in the pair. `regularMarketPrice` is the conversion rate: 1 unit of `fromCurrency` = `regularMarketPrice` units of `toCurrency`.

**FX fetch function:**
```typescript
// Source: live-tested against yahoo-finance2 v3.13.0
async function fetchFxRate(fromCurrency: string, toCurrency: string): Promise<number | null> {
  try {
    const ticker = `${fromCurrency}${toCurrency}=X`;
    const result = await yf.quote(ticker);
    return result?.regularMarketPrice ?? null;
  } catch {
    return null;
  }
}
```

### Pattern 3: SWR Service (mirroring getCachedQuoteSWR)

**What:** `getCachedFxRate(from, to)` — serves from DB if fresh (within 24h), schedules background refresh via `after()` if stale, returns null only if never cached.

```typescript
// Source: mirrors existing getCachedQuoteSWR pattern in src/lib/stock/service.ts
export async function getCachedFxRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number | null> {
  if (fromCurrency === toCurrency) return 1; // same-currency: rate is always 1

  const stale = await isFxRateStale(fromCurrency, toCurrency);
  const cached = await readFxRate(fromCurrency, toCurrency);

  if (stale) {
    after(async () => {
      const rate = await fetchFxRate(fromCurrency, toCurrency);
      if (rate !== null) {
        await writeFxRate(fromCurrency, toCurrency, rate);
      }
    });
  }

  return cached; // null if never cached; last known value if stale
}
```

**Critical:** Return `1` immediately when `fromCurrency === toCurrency`. This avoids unnecessary DB queries and Yahoo calls for same-currency positions.

### Pattern 4: Batch FX Rate Fetching

**What:** The depot page needs FX rates for potentially N distinct stock currencies, all converting to `depotCurrency`. Fetch all needed rates in parallel in the RSC.

```typescript
// In depot page RSC (page.tsx)
const stockCurrencies = [...new Set(
  holdingsDisplay.map(h => h.currency).filter(c => c !== depot.currency)
)];

const fxRates = new Map<string, number | null>();
fxRates.set(depot.currency, 1); // same currency: rate = 1

await Promise.all(
  stockCurrencies.map(async (stockCurrency) => {
    const rate = await getCachedFxRate(stockCurrency, depot.currency);
    fxRates.set(stockCurrency, rate);
  })
);
```

### Pattern 5: Pure Conversion Utility

**What:** A pure `convertAmount(amount, fromCurrency, toCurrency, rates)` function — no I/O, easy to test.

```typescript
// In src/lib/fx.ts
export interface FxRates {
  [fromCurrency: string]: number | null;
}

/**
 * Convert amount from one currency to another.
 * Returns null if rate unavailable (callers fall back to native currency display).
 */
export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  rates: Map<string, number | null>
): number | null {
  if (fromCurrency === toCurrency) return amount;
  const rate = rates.get(fromCurrency);
  if (rate === null || rate === undefined) return null;
  return amount * rate;
}
```

### Pattern 6: Dual-Currency Display in HoldingsTable

**What:** Market value and P&L cells show the converted value prominently, native currency below in muted smaller text. The secondary line is hidden when currencies match.

**HoldingRow extension:**
```typescript
// Additions to existing HoldingRow interface
export interface HoldingRow {
  // ... existing fields ...
  convertedMarketValue: string | null;    // converted to depot base currency, or null if rate unavailable
  convertedPnl: string | null;            // P&L in depot base currency
  depotCurrency: string;                  // the depot's base currency (for display)
  fxRate: number | null;                  // applied rate, for tooltip text
}
```

**Cell rendering pattern:**
```tsx
// Market value cell — dual currency
<TableCell className="tabular-nums">
  <div>
    <div>{convertedMarketValue !== null
      ? formatCurrency(parseFloat(convertedMarketValue), depotCurrency)
      : <span className="text-muted-foreground">N/A</span>}
    </div>
    {currency !== depotCurrency && (
      <div className="text-xs text-muted-foreground">
        {currentPrice !== null
          ? formatCurrency(parseFloat(currentPrice) * parseFloat(quantity), currency)
          : 'N/A'}
      </div>
    )}
  </div>
</TableCell>
```

### Pattern 7: FX Rates Unavailable Banner

**What:** When `getCachedFxRate` returns null for any required rate, show a banner and fall back to native currency display. Do NOT show stale rates.

```tsx
// In DepotHoldingsSection or HoldingsTable
{fxUnavailable && (
  <div className="text-sm text-muted-foreground bg-muted/50 rounded px-3 py-2 mb-2">
    FX rates unavailable — showing native currencies
  </div>
)}
```

**`fxUnavailable` logic:** True if `fxRates` map contains any `null` for a currency that differs from the depot base currency.

### Anti-Patterns to Avoid

- **Fetching FX rates per holding in a loop:** Always batch all distinct currencies first, then apply in-memory. N sequential DB calls is O(N) latency.
- **Using `getCachedFxRate` (SWR) in background tasks:** SWR's `after()` only works within a Next.js request context. For any batch/cron use, call the blocking variant.
- **Storing FX rates as `float` in Prisma:** SQLite stores them as REAL (IEEE 754); use `Decimal` for correctness in financial math.
- **Converting `avgCost` or `totalCost` with today's FX rate:** These are historical cost basis fields — context decision says "avg cost stays in native currency."
- **Applying FX to performance chart data points:** Locked as deferred — performance chart stays in native currencies.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| FX rate source | Custom FX scraper | `yf.quote('EURUSD=X')` | Already working, zero new dependencies, live-tested |
| Rate caching | Custom TTL layer | Prisma FxRateCache (mirrors FundamentalsCache) | Consistent with existing pattern; survives restarts |
| SWR background refresh | Custom polling | `next/server after()` | Already used in getCachedQuoteSWR; proven in this codebase |
| Currency conversion math | Custom rounding library | Prisma.Decimal multiplication | Sufficient for 2-decimal display; no new dep |

**Key insight:** The entire FX layer can be built by duplicating and adapting two existing files (`cache.ts` → `fx-cache.ts`, service.ts → `fx-service.ts`) with minimal new logic. The hard work (SWR, fallback, TTL) is already solved.

## Common Pitfalls

### Pitfall 1: Fetching FX rates inside the holdings loop
**What goes wrong:** N database queries (or N Yahoo calls) — one per holding. Causes O(N) latency on depot load.
**Why it happens:** Natural to think "for each holding, get the FX rate for its currency."
**How to avoid:** Collect all distinct `stock.currency` values upfront → batch-fetch all needed rates → apply from in-memory map.
**Warning signs:** Multiple `getCachedFxRate` calls inside a `.map()`.

### Pitfall 2: Null rate not handled gracefully
**What goes wrong:** Crashes or shows "NaN€" when a FX rate has never been cached (first-ever load for a currency pair).
**Why it happens:** `null * price = NaN`; `null.toFixed()` throws.
**How to avoid:** `convertAmount()` returns `null` when rate is null; all display code checks for null before formatting.
**Warning signs:** `formatCurrency(null * price, currency)` patterns.

### Pitfall 3: Same-currency short-circuit missing
**What goes wrong:** Unnecessary DB query (or Yahoo call) for EUR→EUR (rate = 1.0).
**Why it happens:** Generic `getCachedFxRate('EUR', 'EUR')` without early-return guard.
**How to avoid:** `if (fromCurrency === toCurrency) return 1` at the top of `getCachedFxRate`.
**Warning signs:** FxRateCache rows with `fromCurrency === toCurrency`.

### Pitfall 4: Converting historical cost basis
**What goes wrong:** `avgCost` displayed in depot base currency using today's FX rate is misleading — the user paid that amount at a historical rate.
**Why it happens:** Misunderstanding the requirement — only current market value gets converted.
**How to avoid:** Locked decision: avg cost and total cost columns always show native currency.
**Warning signs:** `convertAmount(avgCost, ...)` calls.

### Pitfall 5: P&L percentage vs. absolute P&L inconsistency
**What goes wrong:** P&L% shown in depot currency (wrong) vs. native currency (correct).
**Why it happens:** Converting both P&L amount and P&L% instead of just the amount.
**How to avoid:** Locked decision: P&L% stays in native currency (pure stock performance); only absolute P&L amount is converted.
**Warning signs:** `convertedPnlPct` field or similar.

### Pitfall 6: FX rate `currency` field from Yahoo is always the `toCurrency`
**What goes wrong:** Code tries to use `result.currency` from Yahoo quote to determine conversion direction, getting confused.
**Why it happens:** Yahoo returns `currency: "EUR"` for `USDEUR=X`, which looks like it's the from-currency.
**How to avoid:** Ignore `result.currency`; the rate is always "1 {fromCurrency} = rate {toCurrency}" based on the ticker you requested.
**Warning signs:** Logic branching on `result.currency` from FX pair quotes.

## Code Examples

Verified patterns from official sources and live tests:

### FxRateCache Staleness Check
```typescript
// Source: mirrors isPriceStale in src/lib/stock/cache.ts; FxRateCache uses fetchedAt (not date field)
const FX_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours — same as PriceCache

export async function isFxRateStale(
  fromCurrency: string,
  toCurrency: string
): Promise<boolean> {
  const row = await prisma.fxRateCache.findUnique({
    where: { fromCurrency_toCurrency: { fromCurrency, toCurrency } },
    select: { fetchedAt: true },
  });
  if (!row) return true;
  return Date.now() - new Date(row.fetchedAt).getTime() > FX_TTL_MS;
}
```

### FxRateCache Write Helper
```typescript
// Source: mirrors writeFundamentalsCache pattern in src/lib/stock/cache.ts
export async function writeFxRate(
  fromCurrency: string,
  toCurrency: string,
  rate: number
): Promise<void> {
  await prisma.fxRateCache.upsert({
    where: { fromCurrency_toCurrency: { fromCurrency, toCurrency } },
    create: {
      fromCurrency,
      toCurrency,
      rate: new Prisma.Decimal(rate),
      fetchedAt: new Date(),
    },
    update: {
      rate: new Prisma.Decimal(rate),
      fetchedAt: new Date(),
    },
  });
}
```

### Batch FX rate fetch in depot RSC
```typescript
// Collect unique foreign currencies (those that differ from depot base currency)
const stockCurrencies = [...new Set(
  holdingsDisplay
    .map(h => h.currency)
    .filter(c => c !== 'N/A' && c !== depot.currency)
)];

// Batch fetch all needed FX rates in parallel
const fxRates = new Map<string, number | null>();
fxRates.set(depot.currency, 1); // identity rate for same currency

await Promise.all(
  stockCurrencies.map(async (stockCurrency) => {
    const rate = await getCachedFxRate(stockCurrency, depot.currency);
    fxRates.set(stockCurrency, rate);
  })
);

// Determine FX availability for banner
const fxUnavailable = stockCurrencies.some(c => fxRates.get(c) === null);

// Apply to each holding
const holdingsWithFx = holdingsDisplay.map(h => {
  const converted = convertAmount(
    parseFloat(h.currentPrice ?? '0') * parseFloat(h.quantity),
    h.currency,
    depot.currency,
    fxRates
  );
  return {
    ...h,
    convertedMarketValue: converted?.toFixed(2) ?? null,
    fxRate: fxRates.get(h.currency) ?? null,
  };
});
```

### FX timestamp display
```tsx
// "FX rates as of 14:30" — show latest fetchedAt from FxRateCache
// Source: fetch in RSC, format and pass as prop string
const fxTimestamp = latestFxFetchedAt
  ? new Date(latestFxFetchedAt).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  : null;
// In JSX:
{fxTimestamp && (
  <p className="text-xs text-muted-foreground">FX rates as of {fxTimestamp}</p>
)}
```

### Tooltip showing applied rate
```tsx
// Applied to converted value cells — use title attribute for simplicity
// or Radix Tooltip for styled version
<span title={`1 ${row.currency} = ${row.fxRate?.toFixed(4)} ${depotCurrency}`}>
  {convertedValue}
</span>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Per-currency fragmented totals (DASH-04) | Single depot-base-currency total (FX-02) | Phase 17 | Dashboard shows one number per depot instead of N currency buckets |
| Holdings table shows native currency only | Dual-currency display (primary: converted, secondary: native) | Phase 17 | User sees true value in their accounting currency |

**Existing infrastructure that FX conversion builds on:**
- `Transaction.fxRate` already present in schema — used for cash balance (already in depot base currency)
- `Stock.currency` / `PriceCache.currency` — stock's native currency is always stored
- `Depot.currency` — base currency known for every depot
- `exchange-currency.ts` — maps exchange codes to ISO 4217 — not needed for FX conversion (Stock.currency is the authoritative source for which currency to convert from)

## Open Questions

1. **FX rate for `currency: "N/A"` holdings**
   - What we know: When `getCachedQuoteSWR` returns null for a ticker, `HoldingRow.currency` is set to `"N/A"` in the RSC (see line `currency: quote?.currency ?? "N/A"`).
   - What's unclear: Should FX conversion be skipped silently for N/A currency holdings, or should they be treated as native-only?
   - Recommendation: Skip conversion (treat as native). `convertAmount` receives `"N/A"` as `fromCurrency`, `fxRates.get("N/A")` returns undefined, function returns null. No special case needed.

2. **Dividend P&L conversion in dashboard totals**
   - What we know: The dashboard's `currencyGroups` aggregation uses `lastPoint.totalDepotValue` from `computePerformanceTimeline`. This already accounts for dividends (cashBalance includes dividends). The timeline is in native currencies.
   - What's unclear: The dashboard currently sums across holdings per depot currency — but the timeline `totalDepotValue` mixes native stock values with cash (which may include foreign-currency dividends at `fxRate`).
   - Recommendation: The dashboard's unified total is built from FX-converted stock holdings + cash balance (already in depot base currency via `Transaction.fxRate`). This is computed fresh in the RSC, not via the performance timeline.

3. **FX rate timestamp source**
   - What we know: Multiple FX pairs may have different `fetchedAt` timestamps.
   - What's unclear: Should the "FX rates as of 14:30" show the oldest or newest fetchedAt?
   - Recommendation: Show the oldest (most conservative) — "rates are at least as fresh as 14:30."

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4.0.18 |
| Config file | `vitest.config.ts` (root) |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FX-03 | `isFxRateStale` returns true when no cache entry | unit | `npm test -- fx-cache` | ❌ Wave 0 |
| FX-03 | `isFxRateStale` returns false when fetchedAt < 24h | unit | `npm test -- fx-cache` | ❌ Wave 0 |
| FX-03 | `isFxRateStale` returns true when fetchedAt > 24h | unit | `npm test -- fx-cache` | ❌ Wave 0 |
| FX-03 | `writeFxRate` upserts rate with correct fields | unit | `npm test -- fx-cache` | ❌ Wave 0 |
| FX-01 | `convertAmount` returns null when rate is null | unit | `npm test -- fx` | ❌ Wave 0 |
| FX-01 | `convertAmount` returns amount * rate correctly | unit | `npm test -- fx` | ❌ Wave 0 |
| FX-01 | `convertAmount` returns amount unchanged when same currency | unit | `npm test -- fx` | ❌ Wave 0 |
| FX-02 | Dashboard unified total — manual (requires browser) | manual | — | manual-only |

### Sampling Rate
- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/lib/stock/__tests__/fx-cache.test.ts` — covers FX-03 (isFxRateStale, writeFxRate, readFxRate)
- [ ] `src/lib/__tests__/fx.test.ts` — covers FX-01 (convertAmount pure utility)

*(No new framework install needed — Vitest already configured and includes `src/**/*.test.ts`)*

## Sources

### Primary (HIGH confidence)
- Live-tested: `yf.quote('EURUSD=X')`, `yf.quote('USDEUR=X')`, `yf.quote('GBPEUR=X')` against yahoo-finance2 v3.13.0 (2026-03-01)
- Codebase read: `src/lib/stock/cache.ts`, `src/lib/stock/service.ts`, `src/lib/stock/yahoo-provider.ts`
- Codebase read: `prisma/schema.prisma` — confirmed FxRateCache model does NOT exist yet
- Codebase read: `src/lib/performance.ts` — confirmed performance chart uses native currencies (no FX conversion needed)
- Codebase read: `src/app/(app)/depots/[id]/page.tsx` — confirmed HoldingRow construction, RSC boundary pattern
- Codebase read: `src/app/(app)/dashboard/page.tsx` — confirmed currency grouping pattern, donut chart data flow
- Codebase read: `src/components/holdings-table.tsx`, `depot-kpi-cards.tsx`, `portfolio-kpi-cards.tsx`

### Secondary (MEDIUM confidence)
- Yahoo Finance FX ticker format (`{FROM}{TO}=X`) — MEDIUM confidence from documentation pattern, upgraded to HIGH via live test
- `Transaction.fxRate` handling for cash balance — confirmed in schema and `computePerformanceTimeline`

### Tertiary (LOW confidence)
- None — all critical claims verified via codebase inspection or live test

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — yahoo-finance2 FX tickers live-tested; Prisma patterns verified in codebase
- Architecture: HIGH — mirroring existing cache.ts/service.ts patterns; RSC data flow confirmed
- Pitfalls: HIGH — identified from reading actual data flow in depot page RSC and holdings table

**Research date:** 2026-03-01
**Valid until:** 2026-04-01 (yahoo-finance2 is community-maintained; FX ticker format stable but check if API changes)
