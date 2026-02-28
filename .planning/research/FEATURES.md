# Feature Research

**Domain:** Value Investor Portfolio Tracker — v2.1 Analytics & Polish
**Researched:** 2026-02-28
**Confidence:** HIGH (codebase read directly; Yahoo Finance capabilities verified via existing code patterns)

> **Scope note:** This file covers v2.1 features only. All v1.0, v1.1, and v2.0 features are
> already shipped. Research focuses on expected behavior, correct feature boundaries, and
> implementation complexity for the NEW features in this milestone only.

---

## What Is Already Built (Do Not Rebuild)

From codebase inspection as of 2026-02-28:

- `performance.ts` — incremental replay loop producing `ChartPoint[]` with `{date, investedCapital, marketValue}`. Currently ignores `CASH_IN`/`CASH_OUT`/`DIVIDEND` transactions.
- `holdings.ts` — WACB cost basis engine. `computeCashBalance` already sums `DIVIDEND` transactions into cash. No `totalDividendsReceived` accumulator yet.
- `format-kpi.ts` — `formatKpi(value, decimals)` uses raw `toFixed`. No thousand separators. No shared currency formatter.
- `Transaction.fxRate` — stored at trade time for historical cost basis. Not used for current market value conversion.
- `Transaction.currency` and `Stock.currency` — per-transaction and per-stock currency already in schema.
- `Depot.currency` — depot base currency already in schema.
- `/dcf/[ticker]` page — loads `FundamentalsCache` + `DcfOverride` + latest `PriceCache` close. Has DCF calculator. No historical chart, no news.
- `yahoo-provider.ts` — uses `yf.quote()` and `yf.quoteSummary()`. No FX pair fetching yet.
- `exchange-currency.ts` — maps Yahoo exchange codes to ISO 4217 currency strings. Exists but only used for display.
- `PriceCache` — stores daily OHLCV per ticker. Already backfilled by `performance.ts`. Historical data available for analysis page chart.
- `FundamentalsCache` — stores P/E, P/B, EV/EBITDA, D/E, Div Yield, EPS, Revenue, FCF, Market Cap, Shares Outstanding. All fields available.
- Portfolio dashboard — shows aggregate totals grouped by currency (no FX conversion). Allocation donut per currency group.

---

## Table Stakes (Users Expect These)

Features that, once committed to in the milestone, users will assume work correctly. Missing or
broken versions break trust in the whole product.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Thousand separators on all numbers | Any financial application formats large numbers with grouping (1,234,567.89). Unformatted numbers (1234567.89) feel like a raw database dump. Already common practice since v2.0's `tabular-nums` convention. | LOW | `Intl.NumberFormat` handles locale-aware grouping. Build a `formatNumber(value, decimals)` and `formatCurrency(value, currency)` util in `src/lib/format-number.ts`. Replace all `toFixed()` calls across holdings, KPI cards, dashboard, transactions, DCF. Also update `formatKpi` in `format-kpi.ts`. |
| Dividends counted in total return | Users record dividends explicitly. Seeing ROI that ignores dividend income gives a false — systematically pessimistic — picture of performance. This is the most common complaint about basic trackers. | LOW | Formula: `totalReturn = (marketValue - totalCost + totalDividendsReceived) / totalCost × 100`. `computeCashBalance` already sums `DIVIDEND` transactions. A dedicated `computeDividendsReceived` helper (filter + reduce on the same transaction array) is all that is needed. No schema change. |
| Dynamic Y-axis on performance graph | A fixed Y-axis starting at 0 compresses small relative movements into noise. When a depot's value hovers between €18,000 and €22,000, the graph line looks flat. Users expect the Y-axis to "zoom in" on the relevant range. | LOW | Recharts `<YAxis domain={[dataMin * 0.95, dataMax * 1.05]} />` or a computed domain derived from actual data min/max. One prop change on the existing `<AreaChart>`. |
| Visual distinction for shared/public depots | Users who share depots with others — or whose depots are public — need to recognise which depots are theirs vs. shared at a glance on the dashboard. Currently all depot cards look identical. | LOW | Subtle visual treatment on depot cards: a colored left border, a badge ("Public" / "Shared"), or a muted background tint. No data model change — `Depot.isPublic` and `DepotShare.accessLevel` already exist. |
| Bulk entry dialog wider on desktop; hidden on mobile | The multi-row bulk entry form introduced in v2.0 is cramped in a standard dialog on desktop (columns are too narrow). On mobile the bulk buttons add visual noise to a form flow that is unusable on small screens. | LOW | Dialog width: add `sm:max-w-4xl` variant class to the bulk entry dialog. Mobile hide: `hidden sm:flex` on the bulk entry trigger buttons. |
| Delete dead code (`watchlist-actions.tsx`) | Dead code in the component tree creates confusion for future development. One orphaned file. | TRIVIAL | Delete `src/components/watchlist-actions.tsx`. No functional change. |
| Database migration docs | Users setting up the app fresh need to know how to apply migrations. Missing from current setup documentation. | TRIVIAL | Add `npx prisma migrate deploy` step to the initial setup instructions. |

---

## Differentiators (Competitive Advantage)

Features that go beyond what portfolio trackers typically offer and align with the value-investor
focus of this app.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Multicurrency FX conversion to depot base currency | Investors holding EUR-denominated stocks in a USD depot currently see separate currency buckets with no unified total. Converting everything to the depot's base currency gives a single "what is my money actually worth in my currency?" answer — the core value proposition. | HIGH | Yahoo Finance exposes FX pairs as queryable tickers: `EURUSD=X` returns the current EUR/USD rate via the existing `yf.quote()` call. No new library required. Store rates in a new `FxRateCache` Prisma model `(fromCurrency, toCurrency, date, rate)` with the same TTL as stock quotes. Apply at depot summary computation and portfolio dashboard. **Important constraint:** do not apply FX conversion retroactively to historical cost basis (that is what `Transaction.fxRate` already records). Apply to current market value display only. |
| Stock analysis page per ticker | A value investor's core workflow is: find a stock → read its fundamentals → run a DCF → decide. Currently these three steps span different pages or require external tools. A unified stock analysis page at `/stock/[ticker]` (or extending `/dcf/[ticker]`) puts them in one place. | MEDIUM | The `/dcf/[ticker]` route already loads `FundamentalsCache` + `PriceCache`. Extend it with: (1) 1-year historical price chart using daily `PriceCache` data in Recharts `<LineChart>` — data already available; (2) fundamentals card with all `FundamentalsCache` fields already displayed on holdings rows — extract into a standalone display component; (3) existing DCF calculator stays in place; (4) news headlines via `yf.quoteSummary(ticker, { modules: ['assetProfile'] })` for company description + optionally `yf.search(ticker)` for news items. |
| Performance graph cash area (gray region = idle cash) | The current performance graph shows "invested capital vs market value" — it ignores cash deposits sitting uninvested. A gray area beneath the market value line representing idle cash gives investors a clearer picture of capital deployment efficiency: how much of my deposited money is working vs. sitting in cash? | MEDIUM | Add `cashBalance` field to `ChartPoint`. In the `performance.ts` replay loop, track a `runningCash` variable: `+= CASH_IN`, `+= DIVIDEND amount`, `-= CASH_OUT`, `-= BUY cost`, `+= SELL proceeds`. Render as a Recharts `<Area dataKey="cashBalance">` in a muted gray below the market value line. |
| Performance graph market value includes cash | The market value line currently shows only stock holdings value. For depots with significant cash positions, total depot value is materially understated. `marketValue = stockMarketValue + cashBalance` gives the true depot value. | LOW | One additive step after the cash area work above: `marketValue += runningCash` per data point. The cash area and this change are implemented together in `performance.ts`. |

---

## Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| FX conversion of dividend history | Would show unified totals in dividend calendar | No reliable free source for historical FX rates at ex-date. Applying today's rate to a past dividend is misleading: it introduces phantom gains/losses from FX drift that did not actually affect the investor. | Keep dividend calendar in native currency per row (already done in v2.0). FX conversion applies to current market value snapshots only, where today's rate is factually correct. |
| Real-time FX rate streaming | Users want live numbers | FX rates for value investing purposes do not require sub-minute precision. Streaming adds polling overhead and race conditions. | Cache FX rates with the same 15-minute intraday TTL as stock quotes. Use the same nightly refresh job. Consistent with existing cache architecture. |
| Time-weighted return (TWR) | More theoretically correct for measuring strategy performance | Requires sub-period return computation at every cash-flow event. Adds significant complexity to `performance.ts`. Overkill for a personal tracker where the user IS the manager making the timing decisions. | Simple total return `(currentValue + dividendsReceived - totalCost) / totalCost` answers "am I up or down including income?" — the question personal investors actually ask. |
| Dividend reinvestment (DRIP) tracking | Some investors auto-reinvest dividends | Would require splitting `DIVIDEND` transaction type into received/reinvested variants, changing the cost basis model, and hiding this complexity from users who don't reinvest. Disrupts the simple transaction model. | Users who reinvest dividends can log a BUY transaction. The system correctly tracks both patterns without a special mode. |
| Benchmark comparison on performance graph | Natural "did I beat the index?" question | TWR vs. MWR mismatch between the depot (with cash flows) and a benchmark (no cash flows) produces misleading comparisons without normalization. Already explicitly out of scope in PROJECT.md. | Acknowledge the limitation. The depot's own market-value-vs-cost-basis graph is the correct personal performance view. |
| Historical KPI charts (P/E over time) | Interesting for trend analysis | Requires storing fundamentals snapshots daily. `FundamentalsCache` is a single-row-per-ticker snapshot, not a time series. Building history would require a new table and a daily snapshot job. Significant infrastructure for an edge-case analytical feature. | Point-in-time fundamentals on the stock analysis page is sufficient. The DCF model already incorporates growth assumptions. |
| Multiple DCF models per ticker (bull/base/bear) | Scenario planning for different outcomes | The two-stage DCF with a 5×5 sensitivity table already covers the scenario range. Three separate models would triple the save state and UI complexity. Already explicitly out of scope in PROJECT.md. | The existing sensitivity table gives the full range of outcomes across discount rate and terminal growth rate assumptions. |

---

## Feature Dependencies

```
Multicurrency FX conversion
    └──requires──> FxRateCache (new Prisma model: fromCurrency, toCurrency, date, rate)
    └──requires──> FX rate fetch via yf.quote('EURUSD=X') — same yf instance, no new library
    └──enhances──> Depot summary totals (unified market value in base currency)
    └──enhances──> Portfolio dashboard KPI cards (single total across currencies)
    └──enhances──> Holdings table (each holding's market value converted to depot base currency)

Performance graph cash area + market value
    └──requires──> ChartPoint extended with cashBalance field
    └──requires──> performance.ts replay loop tracks CASH_IN / CASH_OUT / DIVIDEND / BUY / SELL
    └──enables──> Market value line = stockMarketValue + cashBalance
    └──enhances──> Y-axis scaling (domain must include cashBalance range)

Total return with dividends
    └──requires──> computeDividendsReceived (filter DIVIDEND txns, sum price field)
    └──no schema change — DIVIDEND transactions already exist in Transaction table
    └──enhances──> Holdings table P&L column (show total return % alongside unrealised P&L %)
    └──enhances──> Depot KPI cards (replace simple P&L% with total return %)

Stock analysis page
    └──requires──> PriceCache data (already populated via performance.ts backfill)
    └──requires──> FundamentalsCache (already populated by nightly refresh)
    └──uses──> yf.quoteSummary with assetProfile module (company description)
    └──optional──> yf.search for news headlines (verify freshness before committing)
    └──enhances──> DCF calculator (already embedded at /dcf/[ticker])

Thousand separators
    └──requires──> New formatNumber / formatCurrency utility (src/lib/format-number.ts)
    └──replaces──> All scattered .toFixed() calls across components
    └──updates──> formatKpi in src/lib/format-kpi.ts (add grouping option)
    └──no conflicts with other v2.1 features — independent, build first

Dynamic Y-axis
    └──no dependencies — single Recharts prop change
    └──should coordinate with cash area work (domain must cover cashBalance values)

Bulk entry wider on desktop / hidden on mobile
    └──no dependencies — pure Tailwind class changes

Shared/public depot visual
    └──no dependencies — Depot.isPublic and DepotShare.accessLevel already in schema
```

### Dependency Notes

- **FX conversion requires a new FxRateCache model.** The existing `PriceCache` structure (`ticker, date, close, currency`) could technically store FX pair tickers (`EURUSD=X`) but conflates stock price data with FX data, polluting the price history. A dedicated `FxRateCache` with `(fromCurrency, toCurrency, date, rate)` is the correct separation. Schema migration required — add to Prisma schema, generate migration, document in setup instructions.

- **Total return requires no schema change.** `DIVIDEND` transactions are already in `Transaction` with `price` field holding the dividend amount. `computeCashBalance` already handles this — a `computeDividendsReceived` helper is just a filter + reduce on the same data. This is the lowest-effort high-value feature in the milestone.

- **Performance graph changes are incremental, not a rewrite.** The `computePerformanceTimeline` function already has an incremental replay loop. Extending it to track `runningCash` alongside `runningHoldings` is an additive change. The `ChartPoint` interface needs a new `cashBalance` field — update the interface and all consumers.

- **Stock analysis page reuses the existing `/dcf/[ticker]` route.** The page server component already loads `FundamentalsCache`, `DcfOverride`, and `PriceCache`. Extend the page to fetch `priceCache` with a longer date range (1 year) and render a `LineChart`. The DCF calculator component stays in place. Consider renaming the route from `/dcf/` to `/stock/` for URL semantics — update all links from holdings and watchlist rows.

- **Thousand separators should be built first.** Every other feature in this milestone touches financial display. Building the formatter utility first means new display code (analysis page, FX totals, total return) can use it from the start rather than requiring a second pass.

---

## Build Sequencing for v2.1

Ordered by dependency depth (independent features first, high-dependency features last):

### Phase 1: Formatting Foundation (No Dependencies)

- Thousand separator utility (`format-number.ts`)
- Apply across all existing financial display components
- Dead code cleanup (`watchlist-actions.tsx` delete)
- Database migration docs
- Bulk entry dialog width + mobile hide

### Phase 2: Analytical Additions (Minimal Dependencies)

- Total return with dividends (computeDividendsReceived + display update)
- Dynamic Y-axis on performance graph (Recharts domain prop)
- Shared/public depot visual distinction

### Phase 3: Performance Graph Enhancement (Requires ChartPoint Extension)

- Performance graph cash area (extend timeline replay + ChartPoint interface)
- Performance graph market value includes cash (additive to Phase 3 work)

### Phase 4: Multicurrency FX (Requires New Schema + Data Layer)

- `FxRateCache` Prisma model + migration
- FX rate fetch via `yf.quote('EURUSD=X')`
- Apply FX conversion to depot summary, holdings, and portfolio dashboard

### Phase 5: Stock Analysis Page (Reuses Existing Data)

- Extend `/dcf/[ticker]` with historical price chart
- Fundamentals panel from `FundamentalsCache`
- News/description from `yf.quoteSummary`

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Thousand separators | HIGH — affects every screen | LOW — one util + find/replace | P1 |
| Total return with dividends | HIGH — closes biggest analytical gap | LOW — no schema change | P1 |
| Multicurrency FX conversion | HIGH — unifies fragmented multi-currency totals | MEDIUM — new FxRateCache + aggregation | P1 |
| Dynamic Y-axis performance graph | MEDIUM — visual quality, removes distortion | LOW — one Recharts prop | P1 |
| Performance graph cash area | MEDIUM — completes the performance chart story | MEDIUM — timeline replay extension | P2 |
| Performance graph market value includes cash | MEDIUM — accurate total depot value | LOW — additive to cash area work | P2 |
| Stock analysis page | HIGH — primary value-investor research destination | MEDIUM — extend existing route | P1 |
| Bulk entry wider / hidden mobile | LOW — edge-case polish | LOW — CSS only | P2 |
| Shared/public depot visual | LOW — clarity improvement | LOW — CSS + existing schema fields | P2 |
| Dead code cleanup | LOW — developer hygiene | TRIVIAL — delete one file | P2 |
| Database migration docs | LOW — admin task | TRIVIAL — documentation only | P2 |

**Priority key:**
- P1: Must ship in v2.1 — directly fulfils the milestone's stated analytical goal
- P2: Should ship in v2.1 — polish items; sequence after P1 work

---

## Implementation Notes by Feature

### Thousand Separators

Standard approach: `Intl.NumberFormat` with `useGrouping: true` (the default).

```typescript
// src/lib/format-number.ts
export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
```

Note: `formatKpi` in `src/lib/format-kpi.ts` uses raw `toFixed`. Update it to call `formatNumber`, or add an overload for KPI-specific formatting (KPIs like P/E ratios do not need thousand separators but large values like Market Cap do).

### Total Return Calculation

Simple total return is correct for personal investing decisions. It answers "am I up or down including all income received?".

```
totalReturn% = (currentMarketValue - totalCostBasis + totalDividendsReceived) / totalCostBasis × 100
```

`totalDividendsReceived` = sum of `Transaction.price` for all `DIVIDEND` type transactions in the depot.

The existing `computeCashBalance` in `holdings.ts` already accumulates dividends as `cash += price` for `DIVIDEND` type. A dedicated `computeDividendsReceived` function is 4 lines. Display: add a "Total Return" stat to depot KPI cards and holdings table summary row.

### Multicurrency FX Conversion

Yahoo Finance exposes FX pairs as regular ticker symbols. `yf.quote('EURUSD=X')` returns the current EUR/USD spot rate as `regularMarketPrice`. This works with the existing `yahoo-provider.ts` `getQuote` function without modification.

**New Prisma model:**

```prisma
model FxRateCache {
  fromCurrency String
  toCurrency   String
  date         DateTime
  rate         Decimal

  @@id([fromCurrency, toCurrency, date])
  @@index([fromCurrency, toCurrency, date])
}
```

**Fetch pattern:** at depot summary computation, determine all distinct `Transaction.currency` values in the depot. For each that differs from `Depot.currency`, fetch `{fromCurrency}{toCurrency}=X` via `yf.quote()`. Cache in `FxRateCache`. TTL: same as stock quotes (15-minute intraday).

**Applied to:** current market value aggregation in the depot summary, portfolio dashboard totals. **Not applied to:** historical cost basis (that is what `Transaction.fxRate` records at trade time).

### Stock Analysis Page

Extend `/dcf/[ticker]` route in place (or add `/stock/[ticker]` with a redirect from the DCF route for backward compatibility):

1. **Historical price chart:** fetch `PriceCache` rows for the last 365 days for the ticker. Data already populated. Render as Recharts `<LineChart width="100%" height={200}>` with a `<Line dataKey="close">`. Time-range selector (1M / 3M / 1Y) changes the date filter — client-side filter on already-fetched data.

2. **Fundamentals panel:** all `FundamentalsCache` fields are already displayed on holdings table rows. Extract the formatKpi calls into a `<FundamentalsCard>` component and render on both the analysis page and the holdings row (DRY).

3. **DCF calculator:** already present at `/dcf/[ticker]`. Keep in place — no changes needed.

4. **Company description and news:** `yf.quoteSummary(ticker, { modules: ['assetProfile'] })` returns `longBusinessSummary` (company description, HIGH confidence — field is stable). For news, `yf.search(ticker)` returns recent news items with `title`, `link`, `publisher`. LOW confidence on news freshness and reliability — validate before committing news to the UI. If unreliable, ship without news and add later.

### Performance Graph Cash Area

Extend `ChartPoint` interface:

```typescript
export interface ChartPoint {
  date: string;
  investedCapital: number;  // stock cost basis
  cashBalance: number;       // NEW: uninvested cash + dividends received
  marketValue: number;       // stock holdings value only (existing)
  totalValue: number;        // NEW: marketValue + cashBalance
}
```

In the `computePerformanceTimeline` replay loop, add a `runningCash` accumulator alongside `runningHoldings`:

```
BUY:       runningCash -= qty * price * fxRate + fees
SELL:      runningCash += qty * price * fxRate - fees
CASH_IN:   runningCash += price (amount deposited)
CASH_OUT:  runningCash -= price (amount withdrawn)
DIVIDEND:  runningCash += price (dividend received)
```

In the Recharts component, render:
- `<Area dataKey="totalValue">` — total depot value (primary, existing green/blue color)
- `<Area dataKey="cashBalance">` — cash portion (gray, stacked beneath)
- `<Area dataKey="investedCapital">` — cost basis reference line (existing)

Dynamic Y-axis domain must cover `[min(investedCapital, cashBalance) * 0.95, max(totalValue) * 1.05]`.

### Depot Visual Distinction (Shared/Public)

On `DepotCard` component, read `depot.isPublic` and whether the current user is the owner vs. a shared viewer:

- **Owner's own depot:** default card style
- **Public depot owned by another user:** subtle muted background (`bg-muted/20`) + "Public" badge
- **Shared-with-me depot:** subtle accent border + "Shared" badge with access level ("Read" / "Write")

The `DepotShare` records and `Depot.isPublic` are already available in the depot listing query.

---

## Competitor Reference

| Feature | Sharesight | Yahoo Finance Portfolios | Depot Manager v2.1 Approach |
|---------|------------|--------------------------|------------------------------|
| Total return with dividends | Automatic from dividend history | Approximate | Exact: sum of recorded DIVIDEND transactions |
| Multicurrency FX | Yes, live spot rates | Yes | Yahoo FX tickers via existing yf instance; FxRateCache |
| Stock analysis page | Separate product | Full page per ticker | Value-investor focused: price chart + fundamentals + DCF |
| Thousand separators | Yes | Yes | Intl.NumberFormat utility across all components |
| Performance chart | Time-weighted, with benchmarks | Simple line | Market value vs cost basis; cash area shows deployment |

---

## Sources

- Codebase direct read (ground truth, HIGH confidence):
  - `src/lib/performance.ts` — ChartPoint interface, replay loop structure
  - `src/lib/holdings.ts` — WACB engine, computeCashBalance
  - `src/lib/format-kpi.ts` — current toFixed pattern
  - `src/lib/stock/yahoo-provider.ts` — yf.quote() and yf.quoteSummary() patterns
  - `src/lib/stock/exchange-currency.ts` — exchange to currency mapping
  - `prisma/schema.prisma` — Transaction.fxRate, Transaction.currency, Depot.currency, FundamentalsCache fields
  - `src/app/(app)/dcf/[ticker]/page.tsx` — existing stock page structure
- [yahoo-finance2 npm package](https://www.npmjs.com/package/yahoo-finance2) — confirms yf.quote('EURUSD=X') pattern (MEDIUM confidence — community-maintained, not official Yahoo API)
- [Yahoo Finance EUR/USD live rate](https://finance.yahoo.com/quote/EURUSD=X/) — confirms FX pair ticker format is active (HIGH confidence)
- [MDN Intl.NumberFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) — standard, authoritative (HIGH confidence)
- [Recharts YAxis API](https://recharts.github.io/en-US/api/YAxis/) — domain prop for dynamic scaling (HIGH confidence)
- [Total return formula — The Motley Fool](https://www.fool.com/investing/how-to-invest/stocks/stock-total-return/) — standard finance definition (HIGH confidence)
- [TWR vs MWR guide — AllInvestView 2026](https://www.allinvestview.com/articles/portfolio-returns-guide/) — confirms simple total return is appropriate for personal investors (MEDIUM confidence)
- [Multicurrency portfolio tracking — AllInvestView 2026](https://www.allinvestview.com/articles/multi-currency-portfolio-guide/) — standard FX conversion patterns (MEDIUM confidence)

---

*Feature research for: Value Investor Portfolio Tracker — v2.1 Analytics & Polish*
*Researched: 2026-02-28*
