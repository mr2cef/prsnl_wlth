# Pitfalls Research

**Domain:** Stock portfolio tracker — v2.1 Analytics & Polish additions to existing Depot Manager
**Researched:** 2026-02-28
**Confidence:** HIGH — primary sources are direct codebase analysis of all affected files, verified against library behavior

---

## Critical Pitfalls

### Pitfall 1: Dividends Double-Counted in Total Return

**What goes wrong:**
The DIVIDEND transaction type already adds to `cashBalance` via `computeCashBalance` (holdings.ts line 146: `DIVIDEND → cash += price`). If the developer adds dividend income to the ROI/TWR calculation by also accumulating it inside `computePerformanceTimeline`, the same dividend is counted twice — once as cash received (already reflected in the existing cash balance) and once as a "return boost" in the KPI card.

**Why it happens:**
The developer sees "dividends should count in total return" and adds dividend accumulation to the performance replay loop without auditing what the holdings layer already does with DIVIDEND transactions. The two systems (cash balance vs. performance timeline) are separate code paths that both process DIVIDEND records.

**How to avoid:**
Define clearly where dividend contribution to total return lives. The correct approach: the performance timeline tracks stock market value only; total return = `(marketValue - investedCapital + cumulativeDividends) / investedCapital`. Accumulate `cumulativeDividends` as a separate running total inside `computePerformanceTimeline` by iterating DIVIDEND transactions and summing their `price` field. Add a `dividendsReceived` field to `ChartPoint` if you want a per-day breakout. Never route dividends through `investedCapital` (that would incorrectly inflate the baseline cost). Unit test the formula: one BUY + one DIVIDEND (no price change) = total return exactly equals dividend yield.

**Warning signs:**
- Total Return % is larger than expected for dividend-heavy holdings after the change
- KPI card "Total Return" exceeds unrealized P&L by more than 2× the known dividend amount
- Test scenario: 1 BUY + 1 DIVIDEND + price unchanged shows total return = 2× dividend amount

**Phase to address:**
Total return / TWR calculation update phase. Add unit tests verifying the formula against known cases before wiring to UI.

---

### Pitfall 2: FX Rate Is Hardcoded to 1 for All Existing Transactions — Cannot Be Silently Fixed

**What goes wrong:**
Every transaction in the database was created with `fxRate = new Prisma.Decimal(1)` (transactions/route.ts line 167: `// hardcoded for Phase 3; field exists for future use`). When FX conversion is added to the performance timeline and holdings calculations, code will read that stored `fxRate` field. For all historical transactions it is `1`, meaning base-currency cost basis is wrong for any non-base-currency purchase. The performance graph invested capital and the portfolio KPIs will silently show wrong numbers for depots with foreign-currency holdings bought before v2.1.

**Why it happens:**
The schema was designed correctly (fxRate field exists), but the API never populated it. When FX support is added later, developers assume existing data is valid and skip planning for the data quality gap. The bug is silent — numbers are returned, they are just wrong.

**How to avoid:**
Treat all existing `fxRate = 1` rows as a known data quality gap, not a bug to fix silently. Two valid options: (a) Add a visible disclaimer on the performance graph: "Performance figures for foreign-currency transactions before v2.1 assume a 1:1 FX rate. Edit transactions to correct." (b) Prompt users on first FX-aware page load to review and correct FX rates for old transactions. Never silently backfill historical FX rates using a live spot rate — the rate at transaction date is what matters, and today's rate is wrong for past dates. Document the limitation in the UI.

**Warning signs:**
- Performance graph invested capital jumps discontinuously when the FX feature is deployed
- Portfolio KPI totals change without any user action after the update
- No user-facing communication exists about the pre-v2.1 data quality limitation

**Phase to address:**
Multicurrency FX phase. Decide the data migration strategy as the very first step, before writing any FX calculation code.

---

### Pitfall 3: Historical FX Rates Are Not Reliably Available from Yahoo Finance Free Tier

**What goes wrong:**
`yahoo-finance2` does not provide historical FX rates via the same `historical()` call used for stocks in a documented, guaranteed way. `yf.historical('EURUSD=X', ...)` works for major pairs in testing but returns sparse or zero rows for less common pairs, and breaks entirely for some currency combinations. If the implementation plan includes auto-backfilling historical FX rates to correct the `fxRate = 1` problem for old transactions, this will fail silently for some users (those with exotic currencies) and be inconsistent for all users.

**Why it happens:**
Developers see currency pairs like `EURUSD=X` in Yahoo Finance's web interface and assume `yf.historical()` works identically to stock historical data. The library does support this call but Yahoo's backend coverage is inconsistent and undocumented for FX pairs.

**How to avoid:**
Scope the FX feature to user-entered rates only: show an FX rate input field in the transaction form, pre-populated by a live spot rate fetch (`yf.quote('EURUSD=X')`) at form load time, with manual override. Store whatever the user confirms. Do NOT attempt to auto-populate historical FX rates from Yahoo for old transactions — it is unreliable and the stored transaction-date rate is what accounting correctness requires anyway. Only show the FX input when the transaction currency differs from the depot's base currency.

**Warning signs:**
- `yf.historical('CHFEUR=X', ...)` returns 0 rows in staging for a CHF user
- FX backfill adds 3–15 seconds to performance timeline computation
- Some users get FX correction, others do not — depending on their currency pair

**Phase to address:**
Multicurrency FX phase. Decide the data entry model (user-entered vs. auto-fetched) before writing any API code.

---

### Pitfall 4: Performance Timeline `marketValue` Is a Mixed-Currency Sum — Already Flagged in Code

**What goes wrong:**
`computePerformanceTimeline` computes `marketValue` as `sum(qty * price)` where `price` comes from `PriceCache`. PriceCache stores prices in the stock's native currency. When a USD-base depot holds EUR-denominated stocks (e.g., ASML.AS), `marketValue` adds EUR prices and USD prices together as if they are the same unit. The result is numerically wrong. The TODO comment in `performance.ts` line 110 explicitly flags this: `// TODO: multi-currency FX conversion for market value`.

**Why it happens:**
The timeline was built before multicurrency was in scope. The code compiles, runs, and returns a value without error — it just returns an inaccurate number when currencies differ. The bug is invisible unless you check the math manually.

**How to avoid:**
When adding FX support, `computePerformanceTimeline` must convert each holding's market value to the depot's base currency before summing. The `PriceCache.currency` field already exists for this check. The minimum viable approach: use the transaction's stored `fxRate` as the conversion factor — `marketValue += qty * price * fxRate` for each holding. This is not dynamically precise (it uses the buy-date rate, not the current rate) but is at least internally consistent and honest. Add a warning label on the graph if any holding's `PriceCache.currency` differs from `depot.currency`.

**Warning signs:**
- A EUR-denominated stock in a USD depot makes the `marketValue` number inconsistent with mental math
- `marketValue` in the timeline does not change when a foreign stock's price stays flat but FX moves

**Phase to address:**
Multicurrency FX phase. Must be fixed in `computePerformanceTimeline` and tested with a depot that holds stocks in at least two different currencies.

---

### Pitfall 5: `formatKpi` Arithmetic Breakage When Adding Thousand Separators

**What goes wrong:**
`formatKpi` currently returns `num.toFixed(decimals)` — a plain string like `"12345.67"`. Across the codebase, multiple call sites pass this raw string to `parseFloat()` for further arithmetic. Notable examples: `holdings-table.tsx` line 143 does `parseFloat(row.dividendYield) * 100` to convert a stored fraction to a percentage. If `formatKpi` (or the data serialization layer) is changed to emit thousand-separated strings like `"12,345.67"` (en-US) or `"12.345,67"` (de-DE), then `parseFloat("12.345,67")` returns `12.345` — silently wrong, not a visible error.

**Why it happens:**
`formatKpi` is used in two ways that the codebase treats as equivalent: as a display formatter and as a value-shaping step before further arithmetic. The function is called both in the render step (display) and in value pipeline steps (arithmetic). When display concerns are added to it, the arithmetic use cases silently break.

**How to avoid:**
Do not change the output format of `formatKpi`. Instead, add a separate `formatWithSeparators(value: string | number, decimals?: number): string` display utility that applies thousand separators and is only called at the final JSX render step. Audit every call site of `formatKpi` before touching any number formatting: `grep -rn "parseFloat(formatKpi\|parseFloat(row\."` in `src/components/` must return zero hits after the audit is applied. Apply thousand separators at the component render layer, never in the data-shaping or serialization layer.

**Warning signs:**
- `parseFloat("1.234,56")` returning `1` in unit tests after separator change
- Dividend yield showing `0.00%` instead of correct percentage after formatting change
- P&L percentage showing `NaN` or `0` after applying separators upstream of arithmetic

**Phase to address:**
Thousand separator phase. Audit all `parseFloat` call sites first; apply separators only at the terminal render step.

---

### Pitfall 6: Recharts Y Axis Scale Destroyed by Low-Value Cash Area Series

**What goes wrong:**
The performance graph change adds a "cash area" showing the cash balance over time. When added as a third `dataKey` in the existing `ComposedChart`, Recharts calculates the Y axis domain across ALL series. For a depot where the portfolio is €50,000 and cash is €500, Recharts' `auto` domain or `['dataMin', 'dataMax']` pulls the floor toward €0 (because cash starts near zero from early in the timeline). The result: market value and invested capital lines are squished into the top few percent of the chart — all movements appear flat.

**Why it happens:**
Recharts' `auto` domain uses the global min and max across every `dataKey` in the chart. This is known Recharts behavior (GitHub issue #776). Adding a third series with a much smaller value range silently breaks the scale for the existing series.

**How to avoid:**
Compute the Y axis domain explicitly in the component: `const minY = Math.min(...data.map(p => Math.min(p.marketValue, p.investedCapital))) * 0.95` and `const maxY = Math.max(...data.map(p => Math.max(p.marketValue, p.investedCapital))) * 1.05`. Pass `domain={[minY, maxY]}` on the `YAxis`. The cash area can either use a separate Y axis (`yAxisId="cash"` with its own scale) or be clipped at the bottom. Memoize the domain calculation with `useMemo` to avoid recomputing on every render.

**Warning signs:**
- Chart looks flat with all value lines near the very top after cash area is added
- Y axis starts near 0 even when all portfolio values are €50,000+
- Adding a Brush component causes Y axis to rescale unexpectedly when dragged

**Phase to address:**
Performance graph dynamic Y axis phase. Test specifically with a depot where cash balance is < 5% of portfolio value — this is the regression trigger.

---

### Pitfall 7: Stock Analysis Page Duplicates DCF Page Logic Instead of Composing It

**What goes wrong:**
The DCF page at `/dcf/[ticker]` already loads fundamentals, price data, and DCF override settings. A new stock analysis page will need all of this data plus a price chart and news. If the analysis page is built as an independent page (copying the data-fetching and component setup from DCF), the two pages diverge over time: a bug fixed in one is not fixed in the other; the `DcfCalculator` component may be partially duplicated; API routes may be duplicated.

**Why it happens:**
It is faster to start a new file than to refactor an existing page. The DCF page is self-contained, which makes it tempting to use as a template. The developer adds the new features around the copy rather than extracting shared infrastructure first.

**How to avoid:**
Decide the URL and navigation model first: if the stock analysis page is a superset of the DCF page (price chart + fundamentals + DCF + news), make it the canonical destination at `/stocks/[ticker]` and update all existing links from holdings and watchlist rows. Either redirect `/dcf/[ticker]` to `/stocks/[ticker]#dcf` or embed `DcfCalculator` in the analysis page directly — the component is already self-contained and portable. Do not maintain two separate pages that fetch the same fundamentals and price data.

**Warning signs:**
- Two separate `prisma.fundamentalsCache.findUnique({ where: { ticker } })` calls in different page files
- `DcfCalculator` component imported in both `/dcf/[ticker]/page.tsx` and a new analysis page
- Holdings and watchlist rows link to `/dcf/[ticker]` but the canonical analysis page is at a different route

**Phase to address:**
Stock analysis page phase. Define the route hierarchy and component reuse plan as the first step before writing any page code.

---

### Pitfall 8: Performance CAGR Calculation Breaks When Data Range Is Shorter Than Investment Horizon

**What goes wrong:**
`DepotKpiCards` computes CAGR as `(marketValue / investedCapital)^(1/years) - 1` where `years = daysBetween / 365.25` and `daysBetween` is the span from `data[0].date` to `data[data.length - 1].date`. When the user selects a short time range preset (e.g., "1M"), `data[0].date` is one month ago — not the actual investment start date. CAGR for a one-month period annualizes correctly mathematically, but the "invested capital" at `data[0]` is the capital state at one month ago, not at the true start. The CAGR number is misleading for short presets — it implies an annualized return rate from an arbitrary midpoint, not from initial investment.

**Why it happens:**
The KPI component uses the first and last points of whatever filtered data slice is currently visible. When the user switches presets, the visible slice changes but the component does not distinguish "this is a filtered view" from "this is the full history." Adding dividends to total return amplifies this issue: cumulativeDividends within the visible slice is a partial sum, not the total dividend history.

**How to avoid:**
When adding total return with dividends, use the full dataset for cumulative dividend totals, not the filtered visible slice. Either: (a) pass `allData` and `visibleData` separately to `DepotKpiCards` and compute total return from `allData` always, or (b) add a `sinceInception: boolean` flag to the `ChartPoint` annotation so that CAGR is only shown when displaying "All" time data. For short-range presets, replace CAGR with "Return this period" to avoid the misleading annualization.

**Warning signs:**
- CAGR shows `+4,200%` for a 1-month view (extreme annualization of a short period)
- "Total Return (incl. dividends)" changes when the user selects a different time preset
- Cumulative dividends in the KPI card does not match total dividends ever received

**Phase to address:**
Total return / TWR update phase. Audit the KPI card data flow before adding dividends to avoid compounding the existing CAGR time-range problem.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Keep `fxRate = 1` for new transactions even after FX UI is added | No form change needed | FX conversion remains broken for users who skip the FX field | Never — if FX UI is added, the field must be populated |
| Use today's live spot rate as proxy for historical FX rate in performance timeline | Avoids historical FX API calls | P&L graph is inaccurate for periods when rate has moved significantly | Only if labeled "approximate — uses current FX rate for all historical periods" |
| Add thousand separators directly in `formatKpi` | One-line change | Breaks all `parseFloat(formatKpi(...))` and `parseFloat(row.X)` call sites silently | Never |
| Compute `cumulativeDividends` only in the UI component instead of in lib/performance.ts | No API change needed | Dividend logic duplicated and diverges across components | Never — keep in `lib/performance.ts` |
| Add cash area to performance chart as a third data key without explicit Y domain | Fast to implement | Y axis scale driven by smallest series — chart appears flat | Never |
| Fetch news inline on stock analysis page server component | Simple one-file implementation | Blocks page render on slow news API; no caching | Never — use SWR pattern established by existing `getCachedQuoteSWR` |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| `yf.historical('EURUSD=X', ...)` for historical FX | Assuming it is as reliable as stock historical data | Test with actual pairs needed; have a manual override as fallback; do not make this a required code path |
| `yf.quote('EURUSD=X')` for live FX pre-fill | Treating the mid-market rate as the user's actual transaction rate | Pre-populate form with it but require explicit user confirmation; do not silently save |
| Recharts `ComposedChart` with multiple `Area` + `Line` | All data keys contribute to Y axis domain by default | Set `domain` explicitly on `YAxis`; compute min/max from only the primary series |
| `Intl.NumberFormat` de-DE formatted strings | Passing `"1.234,56"` to `parseFloat()` returns `1` | Never pass a formatted string to `parseFloat`; keep raw numbers in the data layer; apply formatting only at render |
| Next.js RSC → Client boundary | Forgetting that new `ChartPoint` fields (e.g., `dividendsReceived`) must be serializable numbers | Always use `.toNumber()` or `.toFixed()` for any `Prisma.Decimal` before the RSC boundary; never pass Decimal objects |
| Yahoo Finance `quoteSummary` for stock analysis | `FailedYahooValidationError` is thrown for some tickers but contains partial usable data | The existing `yahoo-provider.ts` already handles this with `err.result` fallback — reuse that pattern |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| FX rate fetch on every performance timeline computation | Graph load takes 5–15 seconds for long-date-range queries | Store FX rate at transaction entry time; never fetch live FX during timeline computation | Any depot with >12 months of history and foreign holdings |
| Historical FX pairs fetched in parallel during timeline | Yahoo HTTP 429 for users with multiple foreign-currency holdings | Do not fetch historical FX from Yahoo; use stored `fxRate` only | Any depot with 3+ foreign currencies |
| Stock analysis page fetches news in the server render path | Page is slow when news provider is slow or unavailable | Fetch news client-side with SWR pattern; show skeleton; make the render path news-independent | Any time the news API is slow |
| Dynamic Y axis domain recomputed on every render | Chart re-renders lag with 365+ data points | Memoize domain calculation with `useMemo`; recompute only when `data` reference changes | Depots with 2+ years of daily data points |
| `cumulativeDividends` recalculated from raw transactions on every KPI render | KPI cards are slow on depots with high transaction counts | Pre-compute `dividendsReceived` in `computePerformanceTimeline` and include it in each `ChartPoint` | Depots with 100+ dividend transactions |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Stock analysis page includes "you own X shares of this stock" in public response | Leaks personal position data if analysis page is accessible without auth | Keep holdings data out of the analysis page response; analysis is ticker-scoped public data only |
| FX rate input not validated server-side | `fxRate: 0` or negative value corrupts all cost basis calculations | Add `fxRate > 0` and `fxRate <= 10000` validation to the Zod schema in `transactions/route.ts` |
| New `/api/stocks/[ticker]/analysis` route without auth guard | Unauthenticated users access data aggregated by user context | If the route is purely ticker-public data (no user-specific data), an auth guard is optional but must be enforced if any personalization is included |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing "Total Return" without indicating dividends are included | User double-counts mentally if they track dividends separately | Label as "Total Return (incl. dividends)"; show dividend sub-total as a second KPI |
| Hiding bulk-add buttons on mobile with `display: none` but keeping the form accessible | Power users lose workflow on mobile with no explanation | Use `hidden sm:flex` (or equivalent) to hide buttons; add a tooltip or note that bulk entry is desktop-only |
| Performance graph Y axis starting at 0 when portfolio is €50,000 | All movement compressed into top 5% of chart — visually useless | Use dynamic domain with 5% margin above/below actual data range (see Pitfall 6) |
| Thousand separators applied inconsistently — some pages get them, some don't | Numbers look different on different pages; erodes trust and creates confusion | Apply thousand separators app-wide in a single phase; do not ship partial coverage |
| Stock analysis page not reachable from holdings or watchlist rows | Feature has no discoverability; users find it only by typing a URL | Update holdings rows and watchlist rows to link to analysis page instead of (or in addition to) the DCF page |
| FX rate input shown even for same-currency transactions | Cognitive overhead for users whose stocks all trade in the depot's base currency | Only show FX rate input when `transaction.currency !== depot.currency`; hide it conditionally |
| Shared/public depot background color difference is too subtle | Users repeatedly mistake a shared depot for their own and try to edit it | Use a distinct background tint or border accent — test at CSS level to confirm it is perceptible in dark mode |

---

## "Looks Done But Isn't" Checklist

- [ ] **Total Return dividend inclusion:** Run scenario: 1 BUY + 1 DIVIDEND (stock price unchanged) → total return equals dividend yield, not 2× dividend yield
- [ ] **Total Return label:** KPI card label reads "Total Return (incl. dividends)" — check the string, not only the calculation
- [ ] **Thousand separators audit:** `grep -rn "parseFloat(formatKpi\|parseFloat(row\."` in `src/components/` returns zero hits after separator changes
- [ ] **FX rate stored in DB:** Create a EUR transaction in a USD depot, inspect DB row — `fxRate` must not be `1.0` (it should be the live spot rate the user confirmed)
- [ ] **Performance timeline multi-currency:** Add a EUR stock to a USD depot; `marketValue` in KPI cards must be in USD (converted), not a EUR+USD raw sum
- [ ] **Chart Y axis with small cash balance:** Test with portfolio €50,000, cash €500 — chart must show portfolio movement clearly; cash area must not flatten the scale
- [ ] **CAGR for short time ranges:** Switch to "1M" preset — CAGR card either disappears or shows "Return this period" label, not a misleading annualized number
- [ ] **Stock analysis page links:** Holdings table and watchlist rows link to the analysis page; `/dcf/[ticker]` is either redirected or still works
- [ ] **DCF component not duplicated:** `grep -rn "DcfCalculator"` in `src/app/` returns exactly one import location
- [ ] **Dead code deleted:** `grep -rn "watchlist-actions"` across the entire `src/` directory returns zero hits
- [ ] **Bulk entry dialog width:** Test at 1280px viewport — dialog is wider than mobile; bulk add/clear buttons are visible
- [ ] **Bulk entry mobile:** Test at 375px — bulk buttons are hidden; single-entry form is still fully usable
- [ ] **Shared/public depot visual:** Open a shared depot as a non-owner — background color is visually distinct from owned depots in dark mode

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Dividends double-counted in total return | LOW | Fix formula in `computePerformanceTimeline`; redeploy; no data migration needed (computation is on-the-fly) |
| `fxRate = 1` on historical transactions shows wrong totals | HIGH | Add user-facing disclaimer to performance graph; provide a transaction edit path to correct individual FX rates; document the limitation |
| `formatKpi` changed to add separators — arithmetic breaks | MEDIUM | Revert `formatKpi` to original; extract a separate display formatter; fix each call site individually; add a lint rule or comment to guard against future regression |
| Performance timeline market value is mixed-currency | MEDIUM | Add currency check and `fxRate` multiplication in `computePerformanceTimeline`; no schema change needed; redeploy fixes the numbers |
| Stock analysis page duplicates DCF logic — divergence found | HIGH | Extract shared data-fetching to a server action or shared API route; merge components; update all navigation links in one PR |
| Chart Y axis broken by cash area series | LOW | Add explicit `domain` prop to `YAxis` with memoized min/max computation; one-line fix |
| CAGR misleading on short time presets | LOW | Hide CAGR card when time range is less than 1 year; show "Period return" instead |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Dividends double-counted in total return | Total return / TWR update phase | Unit test: 1 BUY + 1 DIVIDEND + unchanged price → total return = dividend yield, not 2× |
| `fxRate = 1` on historical data | Multicurrency FX phase (decide data migration strategy first) | User-facing disclaimer added; DB audit shows old rows still have fxRate=1 but UI acknowledges it |
| Historical FX unavailable from Yahoo | Multicurrency FX phase (data entry model) | FX input field in transaction form; `yf.quote('EURUSD=X')` pre-populates but user confirms |
| Performance timeline mixed-currency market value | Multicurrency FX phase (`performance.ts` fix) | Test: EUR stock in USD depot — `marketValue` shown in USD |
| `formatKpi` arithmetic breakage from separators | Thousand separator phase | `grep -rn "parseFloat(formatKpi\|parseFloat(row\."` returns zero hits after audit |
| Y axis scale flattened by cash area | Performance graph Y axis phase | Test: cash €500 / portfolio €50,000 — portfolio movement clearly visible in chart |
| CAGR misleading on short presets | Total return / TWR update phase | "1M" preset shows no CAGR or "Period return" label, not an annualized number |
| Stock analysis page duplicates DCF | Stock analysis page phase | One `DcfCalculator` import location; `/dcf/[ticker]` links updated |
| Dead code not deleted | Cleanup / dead code phase | `grep -rn "watchlist-actions"` in `src/` returns zero hits |

---

## Sources

- Codebase: `/home/martin/prsnl_wlth/src/lib/performance.ts` — fxRate usage in replay loop; TODO comment line 110 flagging multicurrency; market value computation
- Codebase: `/home/martin/prsnl_wlth/src/app/api/depots/[id]/transactions/route.ts` — `fxRate: new Prisma.Decimal(1)` hardcoded for all transactions (line 167)
- Codebase: `/home/martin/prsnl_wlth/src/lib/holdings.ts` — DIVIDEND adds to cash balance (line 146) — double-count risk confirmed
- Codebase: `/home/martin/prsnl_wlth/src/lib/format-kpi.ts` — `toFixed` only, no thousand separators; downstream `parseFloat` call sites confirmed
- Codebase: `/home/martin/prsnl_wlth/src/components/holdings-table.tsx` — line 143: `parseFloat(row.dividendYield) * 100` — would break on formatted strings
- Codebase: `/home/martin/prsnl_wlth/src/components/depot-kpi-cards.tsx` — CAGR calculation uses `data[0].date` to `data[last].date` — breaks on filtered presets
- Codebase: `/home/martin/prsnl_wlth/src/components/depot-performance-chart.tsx` — no explicit Y axis domain; `ComposedChart` with multiple series
- Recharts YAxis auto-domain issue: https://github.com/recharts/recharts/issues/776
- Recharts domain with dataMin/dataMax overflow: https://github.com/recharts/recharts/issues/2149
- Multicurrency portfolio FX conversion pitfalls: https://www.allinvestview.com/articles/multi-currency-portfolio-guide/
- TWR dividend inclusion: https://www.sharesight.com/blog/time-weighted-vs-money-weighted-rates-of-return/
- `Intl.NumberFormat` behavior and parseFloat incompatibility: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat

---
*Pitfalls research for: Depot Manager v2.1 Analytics & Polish*
*Researched: 2026-02-28*
