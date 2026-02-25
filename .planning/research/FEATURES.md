# Feature Research

**Domain:** Value Investor Portfolio Tracker — v1.1 Analytics Features
**Researched:** 2026-02-25
**Confidence:** HIGH (financial domain patterns are stable; UX conventions well-established)

> **Scope note:** This file covers v1.1 analytics additions only. v1.0 features (auth, depots, transactions, holdings, P&L, live ticker search, cash balance) are already shipped. The schema and existing code are used as ground truth for what is already built.

---

## What is Already Built (Do Not Rebuild)

From the schema and codebase inspection:

- `FundamentalsCache`: peRatio, pbRatio, evEbitda, debtEquity, dividendYield, eps, revenue, freeCashFlow, marketCap, sharesOutstanding, totalDebt, totalCash — all already fetched from Yahoo Finance v3 and cached
- `Dividend` table: ticker, exDate, payDate, amount, currency, source ("received" | "announced")
- `DepotSnapshot` table: depotId, date, investedCapital, marketValue, currency — already exists for performance graph
- `WatchlistEntry` + `Tag` + `WatchlistTag` tables: full watchlist with multi-tag already in schema
- `DcfOverride` table: userId, ticker, growthRate1, growthRate2, discountRate, projectionYears, notes — already in schema

This means the data layer decisions are made. Feature research focuses on expected UX behavior and correct feature boundaries.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features that, if missing, make the product feel broken or amateur to a value investor.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| KPIs displayed per holding row | Value investors treat P/E, P/B, Div Yield as essential context alongside price and P&L. A holding without KPIs feels like a spreadsheet from 2005. | LOW | Data already in `FundamentalsCache`. Display-only addition to holdings table. |
| N/A graceful handling on KPIs | Many holdings (loss-making companies, ETFs, foreign small-caps) will have null KPIs. "N/A" is expected; a blank or error is not. | LOW | Already noted in requirements. Null-guard at render layer only. |
| Watchlist with current price | A watchlist without live price is useless. Users expect to see price and movement at a glance. | LOW | Price from `PriceCache`. Already fetched for holdings — same mechanism. |
| Watchlist tags visible and filterable | Tags are inert if you cannot filter by them. Filtering by tag is the primary use case for tags. | LOW | Schema supports it. UI must expose tag-based filter. |
| Dividend calendar showing upcoming dividends | Dividend investors expect to see "when do I get paid next?" alongside their holdings. Any decent tracker provides this. | MEDIUM | Requires `calendarEvents` module from Yahoo Finance v3 (exDate, payDate). `Dividend` table already has exDate/payDate. |
| Performance graph: two-line area chart | Invested capital vs. market value over time is the canonical portfolio performance visualization. Any serious tracker shows it. | HIGH | `DepotSnapshot` table already exists. Data collection is the hard part. |
| DCF intrinsic value displayed per stock | Value investors specifically look for intrinsic value vs. current price. A "value investing" app without DCF is missing its core differentiator. | HIGH | `DcfOverride` table exists. Need computation engine and UI. |
| Margin of safety displayed prominently | After DCF, the next thing a value investor wants to see is margin of safety (how far below intrinsic value is the current price). Must be prominent, color-coded. | LOW | Derived calculation once intrinsic value exists. |

### Differentiators (Competitive Advantage)

Features that go beyond generic trackers and reinforce the value investing identity.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| DCF with user-adjustable assumptions, saved per user/ticker | Most tools either show a static DCF or require the user to export to Excel. Saving per-user overrides means "I set my growth rate for AAPL to 8%, it stays 8% next time I open it" — genuine personal research tool. | HIGH | `DcfOverride` schema already includes growthRate1, growthRate2, discountRate, projectionYears. Two-stage growth is a differentiator over single-rate DCFs. |
| KPIs inline in watchlist (not just price) | Most free watchlists show price and % change. Showing P/E, P/B, Div Yield, EV/EBITDA inline is unusual and directly serves value investors doing quick scans. | LOW | Same `FundamentalsCache` data. Column visibility toggle optional but adds friction — show by default. |
| Dividend calendar integrated with current holdings | Showing "you hold 50 shares of BASF; expected payout: €45 on 2026-04-30" requires cross-referencing holdings with API dividend data. This is rare in free trackers. | MEDIUM | Estimated payout = shares held at ex-date × dividend per share. Holdings are already computed. |
| DCF sensitivity table | A 3×3 grid showing intrinsic value at ±1% growth and ±1% discount rate. Turns the single DCF number into a range, which is more honest and more useful. Standard in professional finance but absent from most retail tools. | MEDIUM | Can be deferred to v1.1.x but high value once base DCF works. |
| Performance graph with snapshot-based history | Building on daily snapshots (already in schema) means the graph is accurate even if the user adds transactions retroactively. Most trackers use live reconstruction which breaks for past transactions. | HIGH | `DepotSnapshot` data must be written when transactions are added. Snapshot backfill logic on first use. |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Real-time price in KPIs | "I want to see KPIs recalculate with live price" | P/E, P/B, EV/EBITDA ratios from Yahoo Finance already incorporate the current price on each fundamentals refresh. Recalculating in real-time adds complexity with no value for a daily-cadence value investor. | TTL-cached fundamentals refresh on page load. Manual refresh button if staleness is a concern. |
| Historical KPI charts (P/E over time) | "How has P/E changed over 5 years?" | Requires storing daily fundamentals history — expensive in data, complex to fetch, and not in Yahoo Finance free data. | Show current KPIs. Historical KPI charts are v2+ or never. |
| Automated dividend detection from broker | "Auto-record dividends when paid" | Requires broker integration which is out of scope. Yahoo Finance dividend data is calendar-based (announced), not account-based (received). | Manual dividend recording with auto-suggested amount from API dividend data is the right boundary. |
| Multiple DCF models per stock (bull/bear/base case) | "I want a bull case and bear case" | Three models per ticker × multiple tickers = UI complexity explosion. Most users only use one model. | The two-stage growth rate (`growthRate1` / `growthRate2`) in `DcfOverride` already encodes a growth deceleration scenario. That is sufficient. |
| Benchmark comparison in performance graph | "Compare my depot vs. S&P 500" | Requires a separate benchmark price history dataset and adds normalization complexity (invested-at-different-times comparison requires TWR). Out of scope per PROJECT.md. | Invested capital vs. market value graph already answers "is my money growing?" adequately. |
| Push notifications for dividend dates | "Notify me before ex-dividend date" | Self-hosted server + small user group + no mobile app = notification infrastructure has no delivery mechanism. | Calendar view in the app is sufficient. Users check their tracker when they want to. |
| Peer comparison (your P/E vs. industry average) | "Is my stock's P/E high or low for its sector?" | Requires industry average data that is not available in Yahoo Finance free tier without additional aggregation work. | Show absolute KPI values. Users know their own benchmarks. Industry averages in v2+. |

---

## Feature Detail: KPIs Per Holding

### Expected Behavior

Value investors scan holdings for overvaluation/undervaluation signals. The expected UX:

1. KPIs appear as additional columns in the holdings table (or in an expandable row/side panel).
2. Each KPI shows a numeric value or "N/A" — never blank, never an error state.
3. Tooltips on KPI column headers explain the metric ("P/E — Price divided by trailing 12-month earnings per share. Lower = cheaper relative to earnings.").
4. No color coding on KPI values themselves — KPI interpretation is context-dependent (a low P/E in one sector is normal in another). Color coding invites false signals.
5. Values are from the `FundamentalsCache` — same TTL and refresh cadence as prices.

### What Columns to Show Where

| Location | KPIs Visible | Rationale |
|----------|--------------|-----------|
| Holdings table (depot page) | P/E, Div Yield | Most important for at-a-glance hold decisions. Space is limited. |
| Holding detail / expand | P/E, P/B, Div Yield, D/E, EV/EBITDA | Full set when user wants detail. |
| Watchlist | P/E, P/B, Div Yield, EV/EBITDA | Watch candidates are evaluated across all metrics. |
| DCF calculator page | All KPIs + DCF inputs | Research mode: full picture. |

### Implementation Notes

- All data already in `FundamentalsCache`. Zero new API calls needed.
- Column display: consider defaulting to P/E and Div Yield in the holdings table with an "expand" affordance.
- Missing data: `null` in DB → display "N/A". Do not attempt to calculate from other fields.
- Format: P/E as `14.2×`, P/B as `1.8×`, EV/EBITDA as `12.5×`, D/E as `0.43`, Div Yield as `3.2%`.

**Confidence:** HIGH — data exists, display is straightforward.

---

## Feature Detail: DCF Calculator

### Expected Behavior

The canonical flow for a value investor opening the DCF calculator:

1. Navigate to a stock (from watchlist or holdings).
2. See auto-populated DCF inputs pulled from `FundamentalsCache`.
3. Review the calculated intrinsic value per share.
4. See margin of safety prominently (green if price < intrinsic value, red if above).
5. Adjust assumptions (growth rate, discount rate) and see intrinsic value update live.
6. Save overrides — next time they open the calculator for that ticker, their saved values are pre-filled.
7. Reset button returns to API-derived defaults.

### DCF Formula (Two-Stage)

The `DcfOverride` schema already encodes the two-stage model with `growthRate1`, `growthRate2`, `discountRate`, `projectionYears`. The standard formula:

```
Stage 1 (years 1 to projectionYears, at growthRate1):
  FCF_n = FCF_0 × (1 + growthRate1)^n

Stage 2 (terminal value at growthRate2, typically 2-3%):
  TV = FCF_projectionYears × (1 + growthRate2) / (discountRate - growthRate2)

Enterprise Value = SUM[FCF_n / (1 + discountRate)^n] + TV / (1 + discountRate)^projectionYears
Equity Value = Enterprise Value - Net Debt
  where Net Debt = totalDebt - totalCash
Intrinsic Value per share = Equity Value / sharesOutstanding
Margin of Safety = (Intrinsic Value - Current Price) / Intrinsic Value × 100%
```

### Auto-Populated Inputs from FundamentalsCache

| Input | Source Field | Default If Missing |
|-------|-------------|-------------------|
| Free Cash Flow (TTM) | `freeCashFlow` | Cannot default — show "unavailable" |
| Net Debt | `totalDebt` - `totalCash` | 0 if both null |
| Shares Outstanding | `sharesOutstanding` | Cannot default — show "unavailable" |
| Growth Rate Stage 1 | No direct API source — use fixed default | 8% |
| Growth Rate Stage 2 (terminal) | No direct API source — use fixed default | 2.5% |
| Discount Rate | No direct API source — use fixed default | 10% |
| Projection Years | No direct API source — use fixed default | 10 |

### Edge Cases That Must Be Handled

| Case | Expected Behavior |
|------|------------------|
| Negative FCF | Show warning: "DCF unreliable — company has negative free cash flow". Still allow calculation but flag it. |
| Missing FCF or sharesOutstanding | Show "Data unavailable — DCF cannot be calculated". Partial data → no intrinsic value number. |
| discountRate <= growthRate2 | Terminal value formula breaks (division by near-zero). Validate and prevent: "Terminal growth rate must be less than discount rate." |
| Negative equity value | Show "Negative equity value — intrinsic value model produces no result". Common for highly leveraged companies. |
| No saved overrides | Use API-derived values with fixed defaults. Do not show a "no data" state — always show a starting calculation. |

### UX Specifics

- Inputs are number fields with increment/decrement controls — not sliders (sliders are imprecise for percentage inputs).
- Growth rates and discount rate shown as percentages (e.g., 8.0%).
- Live recalculation on input change (no "Calculate" button needed — use client-side state).
- "Save assumptions" is explicit (button) not automatic — avoids accidental save on exploration.
- Intrinsic value displayed in same currency as current price.
- Sensitivity table (optional P2): 3×3 grid showing intrinsic value at growthRate1 ± 2%, discountRate ± 1%.

**Confidence:** HIGH for formula, HIGH for UX patterns. MEDIUM for API data availability on non-US stocks (FCF and sharesOutstanding can be null for some international listings).

---

## Feature Detail: Performance Graph

### Expected Behavior

Two-series area or line chart:

1. **Invested Capital** — cumulative net capital deployed into the depot over time (BUY cost + fees, minus SELL proceeds). Changes only on transaction dates.
2. **Market Value** — total value of holdings at each point in time (holdings × price per day).

The visual gap between lines tells the story: above = gain, below = loss.

### Data Source: DepotSnapshot

The `DepotSnapshot` table already stores (depotId, date, investedCapital, marketValue, currency). This is the right architecture — the graph reads from pre-computed snapshots rather than reconstructing from live data.

**Critical implication:** Snapshots must be written whenever the depot's state changes:
- On every new transaction (write snapshot for today)
- Via nightly job (write snapshot for today with current prices)
- On first view (backfill from transaction history if no snapshots exist yet)

### UX Specifics

- Time range selector: 1M, 3M, 6M, 1Y, All — default to All.
- Chart type: area chart with two filled series, the value series layered above the capital series.
- Tooltip on hover: shows date, invested capital amount, market value amount, and gain/loss amount.
- X-axis: dates. Y-axis: currency amount (depot currency).
- If depot has only one transaction and no price history yet: show a message "Not enough history to display graph — check back tomorrow."
- Weekend/holiday gaps: carry forward last known price (standard practice — do not interpolate).
- Granularity: daily is ideal; weekly is acceptable for long histories (reduces chart density).

### Complexity Factors

- Snapshot backfill on first view: must replay all transactions + fetch historical prices for each ticker from `PriceCache`. For a 2-year-old depot with 10 holdings, this could be 10 × ~500 daily price lookups. Must be done asynchronously or on a background job, not in the page render path.
- `PriceCache` already stores per-ticker daily prices — the data exists if it has been fetched. The gap is that historical prices for past dates may not have been fetched at depot creation time.
- Nightly snapshot job: should run after the nightly price refresh, so today's snapshot uses fresh prices.

**Confidence:** HIGH for behavior expectations. MEDIUM for backfill complexity (depends on how much historical price data exists in `PriceCache`).

---

## Feature Detail: Dividend Calendar

### Expected Behavior

Two views:

**1. Upcoming Calendar View**
- Shows dividends expected to be received based on current holdings
- Each row: company name, ticker, ex-dividend date, pay date, dividend per share, estimated total payout (shares held × dividend per share)
- Sorted by ex-dividend date ascending (soonest first)
- Only shows dividends where ex-date is in the future (or within last 30 days — for "did I qualify?")
- Source: `Dividend` table rows with `source = "announced"`, joined with current holdings

**2. Received Dividend History**
- Shows dividends the user has manually recorded as received (DIVIDEND transactions)
- Displays total dividend income per year/quarter
- Source: DIVIDEND-type transactions already in `Transaction` table

### Data Flow

```
Yahoo Finance calendarEvents module → exDate, payDate, amount
    → stored in Dividend table (source = "announced")

User adds DIVIDEND transaction → stored in Transaction table (existing)
    → displayed in transaction history and as income in depot summary
```

### What Yahoo Finance v3 Provides

The `calendarEvents` quoteSummary module provides:
- `exDividendDate` — next ex-dividend date
- `dividendDate` — next pay date

The `summaryDetail` module provides:
- `dividendYield` — trailing dividend yield
- `dividendRate` — annual dividend rate (total per share per year)
- `lastDividendValue` — most recent dividend per share

**Gap:** Yahoo Finance provides only the *next* upcoming ex-dividend date, not a multi-period forward calendar. For a true calendar with 3-6 months of upcoming dividends, the app must extrapolate from frequency (quarterly/annual) — which is error-prone for companies that change their dividend schedule.

**Recommended scope:** Show only confirmed upcoming ex-date from API (single next event per holding). Do not try to project a 6-month forward calendar — unreliable.

### UX Specifics

- Calendar can be a simple table (not a visual calendar widget) — table is more compact and scannable
- Table columns: Ticker, Company, Ex-Date, Pay Date, Per Share, Est. Payout (your shares × per share), Status (upcoming / ex-date passed / paid)
- "Est. Payout" requires knowing shares held at the time of ex-date — use current holdings as approximation (acceptable for near-term dates)
- Currency: dividend currency from `Dividend.currency` — do not convert, display as-is
- If a holding has no upcoming dividend data: omit from calendar (don't show a "no dividend" row — clutters the view)

**Confidence:** HIGH for design. MEDIUM for data availability (international stocks often have incomplete or delayed dividend data in Yahoo Finance).

---

## Feature Detail: Watchlist with Multi-Tag

### Expected Behavior

**Core watchlist view:**
- List of tickers the user is monitoring (not necessarily held in any depot)
- Each row: company name, ticker, current price, price change %, and key KPIs (P/E, Div Yield at minimum)
- Tags shown as small badge chips on each row
- Add to watchlist via ticker search (same Yahoo Finance search as the transaction search)
- Remove from watchlist with confirmation

**Tag management:**
- Tags are user-defined, free-form strings, scoped per user (not per watchlist entry globally)
- One stock can have multiple tags
- Tags are created inline when adding/editing a watchlist entry — no separate "manage tags" page needed
- Existing tags suggested via autocomplete when editing (from `Tag` table for that user)
- Tags appear as filter chips above the watchlist table — clicking a tag chip filters to entries with that tag
- "All" chip deselects filter and shows full watchlist

**Notes:**
- Each watchlist entry can have a freeform notes field (schema supports it: `WatchlistEntry.notes`)
- Notes shown in expanded row or tooltip — not in the main table (too much space)

### UX Specifics

- Watchlist is global (not per-depot) — confirmed in PROJECT.md and schema
- Stocks in the watchlist can overlap with depot holdings — show a small indicator ("In Depot X") for awareness but no coupling
- Filter by multiple tags simultaneously: show entries that have ANY of the selected tags (OR logic is more useful than AND for this use case)
- Sort by: default = date added (newest first), options = name, P/E, price change

**Confidence:** HIGH — schema is already complete for this feature. UX patterns are standard.

---

## Feature Dependencies (v1.1 Specific)

```
[FundamentalsCache — already populated by v1.0]
    └──required by──> [KPIs per holding] (display only)
    └──required by──> [DCF auto-populate] (FCF, debt, shares)
    └──required by──> [Watchlist KPI columns]
    └──required by──> [Dividend calendar] (dividendRate, exDividendDate via calendarEvents)

[Transaction Log — already built in v1.0]
    └──required by──> [Performance graph snapshots] (investedCapital derivation)
    └──required by──> [Dividend calendar] (current holdings for payout estimate)

[DepotSnapshot — schema exists, population pending]
    └──required by──> [Performance graph render]
    (snapshots must be written before graph has data to display)

[Yahoo Finance calendarEvents module — not yet fetched]
    └──required by──> [Dividend calendar upcoming view]
    (currently only financialData, defaultKeyStatistics, summaryDetail are fetched)

[PriceCache historical data]
    └──required by──> [Performance graph snapshot backfill]
    (historical prices needed for backfill if snapshots don't exist)
```

### Dependency Notes

- **KPIs per holding** has no new dependencies — `FundamentalsCache` is already populated. Pure display work.
- **Watchlist** has no new dependencies — schema is complete. Pure display work.
- **Dividend calendar** requires adding `calendarEvents` to the Yahoo Finance quoteSummary fetch — this is a new API module not currently in the provider. Low risk, low complexity addition.
- **DCF calculator** requires no new API data (all fields already in `FundamentalsCache`). Complexity is the computation engine and UI.
- **Performance graph** has the deepest dependency chain: requires `DepotSnapshot` rows to exist, which requires either a snapshot-writing mechanism on transactions or a backfill job. This is the highest-complexity feature.
- **Snapshot backfill** is a one-time operation per depot but requires historical prices from `PriceCache` — if a stock's historical prices are not cached, the backfill will have gaps.

---

## MVP Definition for v1.1

All five features are in scope. Sequencing by dependency depth:

### Build First (No New Dependencies)
- [ ] KPIs per holding — data already cached, pure display addition to holdings table
- [ ] Watchlist with tag filtering — schema complete, pure UI work
- [ ] DCF calculator — computation engine + UI, uses existing `FundamentalsCache`

### Build Second (New API Module Needed)
- [ ] Dividend calendar — add `calendarEvents` to Yahoo Finance fetch, then display

### Build Last (Most Complex)
- [ ] Performance graph — requires snapshot writing mechanism, potential backfill logic, chart component

### Defer to v1.1.x
- DCF sensitivity table — high value but adds complexity; build after base DCF works and is validated
- Multi-currency payout display in dividend calendar — show native currency for now

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| KPIs per holding (display) | HIGH | LOW | P1 |
| Watchlist (core view + tags + filter) | HIGH | LOW | P1 |
| DCF calculator (auto-populate + save) | HIGH | HIGH | P1 |
| Dividend calendar (upcoming) | MEDIUM | MEDIUM | P1 |
| Performance graph | HIGH | HIGH | P1 |
| DCF sensitivity table | MEDIUM | MEDIUM | P2 |
| Watchlist "In Depot" indicator | LOW | LOW | P2 |
| Dividend calendar multi-period projection | LOW | HIGH | P3 (never) |

---

## Competitor Feature Analysis

Observed patterns in comparable free/self-hosted tools (MEDIUM confidence — based on domain knowledge and search findings):

| Feature | Yahoo Finance Portfolio | Portfolio Performance (open source) | DivTracker | Our Approach |
|---------|------------------------|--------------------------------------|------------|--------------|
| KPIs per holding | P/E, Div Yield (US focus) | Price/return focus, few fundamentals | Dividend metrics only | All 5 value investor KPIs per holding |
| DCF calculator | None | None | None | Auto-populate + user override + save — key differentiator |
| Performance graph | Simple % gain only | Invested capital vs. value (excellent) | Not applicable | Invested capital vs. market value from snapshots |
| Dividend calendar | Basic (US stocks) | Yes, integrated with holdings | Core feature, excellent | Holdings-integrated upcoming calendar |
| Watchlist | Yes, basic | Yes, via watchlists | N/A | Tags + KPIs inline — more useful for value investors |
| Sensitivity analysis | None | None | None | DCF sensitivity table (P2) |
| Self-hosted | No | Yes | No | Yes — full data ownership |

---

## Sources

- Yahoo Finance v3 `quoteSummary` modules verified: `financialData`, `defaultKeyStatistics`, `summaryDetail`, `calendarEvents` — from gadicc/yahoo-finance2 GitHub repository (MEDIUM-HIGH confidence, library actively maintained as of 2025-2026)
- `FundamentalsCache` fields confirmed from `/src/lib/stock/yahoo-provider.ts` codebase inspection (HIGH confidence — ground truth)
- `DcfOverride`, `WatchlistEntry`, `Tag`, `Dividend`, `DepotSnapshot` schemas confirmed from `prisma/schema.prisma` codebase inspection (HIGH confidence — ground truth)
- DCF two-stage formula: standard finance textbook definition, stable (HIGH confidence)
- Portfolio Performance open-source tool: performance chart pattern (invested capital vs. market value) — https://help.portfolio-performance.info/en/reference/view/reports/performance/performance-chart/ (MEDIUM confidence)
- Dividend tracker UX patterns: DivTracker, getquin, DivvyDiary observations via web search (MEDIUM confidence)
- GuruFocus DCF calculator UX reference: https://www.gurufocus.com/dcf-calculator (MEDIUM confidence)
- Alpha Spread DCF calculator reference: https://www.alphaspread.com/dcf-value-calculator (MEDIUM confidence)

---

*Feature research for: Value Investor Portfolio Tracker — v1.1 Analytics*
*Researched: 2026-02-25*
