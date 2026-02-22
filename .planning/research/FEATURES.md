# Feature Research

**Domain:** Value Investor Portfolio Tracker (self-hosted web app)
**Researched:** 2026-02-22
**Confidence:** HIGH (financial domain knowledge is stable; these are well-established patterns)

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Add buy / sell transactions manually | Core data entry — without this, nothing works | LOW | Minimum fields: ticker, date, quantity, price per share, optional fee |
| View current holdings per depot | Users need to know what they own | LOW | Derived from transaction log: aggregate buys minus sells |
| Average cost basis per holding | Every serious tracker shows this | MEDIUM | See cost basis section below — average cost method is standard for retail |
| Unrealized P&L per holding | "Am I up or down on this position?" | LOW | (current price × qty) − (avg cost × qty) |
| Total depot value | Sum of all position values | LOW | Aggregation of holdings |
| Stock price display (delayed OK) | Users need current prices to see P&L | LOW | Project already decided: free APIs (yfinance etc.), delayed acceptable |
| Basic KPIs on stock page (P/E, P/B) | Value investors treat these as essential context | LOW | Displayed from API data, not calculated by app |
| Watchlist | Industry standard — users want a "radar screen" | LOW | One list, show price + basic KPIs |
| Dark mode UI | Explicitly required; modern finance apps default to dark | LOW | Already a project requirement |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required by generic trackers, but central to the value investing focus.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Performance graph: invested capital vs current value | Visualizes whether investing decisions are beating the "just sit on cash" benchmark | HIGH | Requires reconstructing historical portfolio state from transactions — see complexity notes |
| DCF intrinsic value calculator with auto-populate | Lets users see margin of safety in one click, then stress-test assumptions | HIGH | Most trackers show KPIs; few integrate DCF. See DCF section for formula detail |
| EV/EBITDA display | Enterprise-value-based valuation is standard for value investors but absent from many free trackers | LOW | Sourced from API data; display only |
| Debt/Equity ratio display | Key solvency signal for value investors; often buried in competitor UIs | LOW | Sourced from API data; display only |
| Dividend tracking (historical + upcoming) | Dividend investors want a record of received income and a forward view | MEDIUM | Two distinct sub-features — see dividend section |
| Watchlist tagging | Enables personal categorization: "researching", "waiting for dip", "sector: energy" | LOW | Multi-tag support; tags scoped to watchlist entry, not global |
| Per-depot public/private visibility | Enables sharing specific depots without exposing entire portfolio | LOW | Access control at depot level |
| Multi-depot per user | Separate long-term vs. speculative, or family member tracking | LOW | Data model decision; UI must make depot switching clear |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem appealing but add complexity without proportional value for this project.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Real-time price streaming (WebSockets) | "I want live prices" | Value investing is long-horizon — tick-by-tick price adds anxiety, not insight. Requires paid APIs or rate-limit workarounds for free tiers. Infrastructure overhead is large. | Refresh on page load + manual refresh button. Daily cache with TTL. Acceptable per project scope. |
| Tax lot accounting (specific lot selection) | Useful for tax optimization | Each country has different rules; multi-jurisdiction tax lot tracking is a product in itself. Premature for v1 with a small trusted user group. | Average cost basis per holding. Clear transaction log is sufficient for users to do their own tax work. |
| Broker / CSV import | "Import my trades from Broker X" | Broker export formats differ widely; parsing is fragile and format-dependent. Maintenance burden is high. | Clean manual entry form. For a small user group, manual entry is viable and keeps data clean. |
| Portfolio comparison vs. benchmark (SPY, etc.) | "How do I compare to the S&P?" | Requires a separate benchmark price-history dataset, complicating data fetching. The invested-capital-vs-value graph already answers "did my money grow?" adequately for v1. | Performance graph shows absolute growth clearly. Benchmark comparison can be v2. |
| Social features (comments, likes, following) | "Make it a community" | Out of scope per project requirements. Adds auth complexity and moderation surface. | Read-only public depot visibility is the correct boundary for this use case. |
| Mobile native app | "I want an app" | Responsive web is sufficient per project scope. Native adds build/release/platform overhead. | Responsive dark-mode web UI. |
| Automated dividend detection | "Mark dividends received automatically" | Free APIs do not reliably deliver per-account dividend payment records. Would require broker integration. | Manual dividend logging with auto-populated suggested amounts from API dividend calendar data. |
| Multiple currencies with FX conversion | "I own stocks in USD and EUR" | FX rate history + conversion makes cost basis ambiguous. Per-position currency tracking is complex. | Recommended approach: store all amounts in original currency, display in original currency. Conversion is out of scope for v1. |

---

## Feature Detail: Transaction Log and Cost Basis

### How It Works

The transaction log is the source of truth for all portfolio state. Every buy and sell is a record. Holdings, cost basis, and P&L are all derived by replaying the log.

**Transaction record minimum fields:**
- `depot_id`
- `ticker` / `stock_id`
- `type`: BUY or SELL
- `date`
- `quantity` (shares)
- `price_per_share` (in stock's native currency)
- `fee` (optional, adds to cost basis for buys)
- `notes` (optional)

**Cost basis method — average cost (recommended for v1):**

Average cost is the right choice for a self-hosted tracker used by retail investors in most European jurisdictions. It is simpler than FIFO/LIFO, matches how most users intuitively think ("what did I pay on average?"), and avoids the tax-lot complexity of specific identification.

```
total_cost = SUM of (quantity × price_per_share + fee) for all BUY transactions
total_shares = SUM of quantity for all BUY transactions (minus shares from SELL transactions still held)
average_cost_per_share = total_cost / total_shares_purchased

# On SELL: average cost per share does NOT change
# Realized P&L on sell = (sell_price - avg_cost_per_share) × qty_sold - sell_fee
# Unrealized P&L on remaining position = (current_price - avg_cost_per_share) × qty_held
```

**User-visible outputs derived from transactions:**
- Current quantity held per ticker per depot
- Average cost per share
- Total cost basis (invested capital for this position)
- Unrealized P&L (absolute and percent)
- Realized P&L (from closed or partially closed positions)
- Transaction history table (filterable by depot and ticker)

**Table stakes behavior users expect:**
- Selling more shares than held should be prevented or warned
- Selling all shares of a position → position disappears from holdings (or shows 0 with history)
- Realized P&L is tracked separately from unrealized
- Transaction list is sortable by date, reversible

**Confidence:** HIGH — these are standard accounting definitions stable across the industry.

---

## Feature Detail: Performance Graph

### What Users Expect

A time-series area or line chart with two series:
1. **Invested capital** — how much money the user has put into the depot (cumulative net cash out: buys minus sells)
2. **Current market value** — what those holdings are worth at each point in time

The visual gap between the two lines is the unrealized gain or loss. A depot "beating cash" is when the value line is above the invested capital line.

### Implementation Complexity — HIGH

This is the most technically complex feature in the project.

**Why it's complex:**

To draw a historical graph, you need the portfolio's market value at every point in time between the first transaction and today. That requires:

1. The full transaction log (to know what was held at each date)
2. Historical price data for every stock ever held, for every day in the depot's history

**Invested capital line** — easy: replay transactions chronologically, accumulate net cash out.

```
For each day from first_transaction_date to today:
  replay all transactions up to that day
  invested_capital[day] = SUM(buy_qty × buy_price + buy_fee) - SUM(sell_qty × sell_price - sell_fee)
  # Only changes on transaction days — constant between transactions
```

**Market value line** — hard: requires historical prices.

```
For each day from first_transaction_date to today:
  holdings[day] = replay transactions to get qty held per ticker
  market_value[day] = SUM(qty_held[ticker] × close_price[ticker][day])
```

This requires fetching historical price data for each ticker from the depot's start date to today. yfinance provides this. The challenge:
- A depot with 10 stocks over 3 years = potentially 10 × 750 data points
- API calls must be cached aggressively or this becomes slow and rate-limited
- Weekends and holidays have no price data — must carry forward last known price
- Data must be stored or re-fetched on each graph render (caching strongly recommended)

**Recommended simplification for v1:**
- Compute the graph on a weekly or monthly granularity rather than daily (dramatically reduces data points)
- Cache historical prices in the database (store fetched history, refresh only for new dates)
- Fall back to "no data before X date" if historical prices are unavailable for a ticker

**User-visible behavior:**
- Chart renders when user opens depot view
- X-axis: time (date), Y-axis: currency value
- Two lines/areas clearly labeled: "Invested Capital" and "Market Value"
- Hovering shows values for that date
- If depot was opened recently, chart may show only a short time range (that's fine)

**Confidence:** HIGH for the concept and requirements. MEDIUM for the specific API data availability (yfinance historical data is generally reliable but has gaps for some global exchanges).

---

## Feature Detail: Watchlist with Tagging

### What Users Expect

- A personal list of tickers the user is monitoring (not necessarily owned)
- Each watchlist entry shows: ticker, company name, current price, and key KPIs (at minimum P/E)
- Tags are user-defined strings attached to a watchlist entry (e.g., "researching", "buy candidate", "sector: tech")
- One stock can have multiple tags
- Tags can be used to filter the watchlist view

### Design Decisions

- **One watchlist per user** (not per-depot) — already decided in PROJECT.md
- A stock can be on the watchlist AND in a depot independently — no coupling
- Tags are scoped to the watchlist entry (not global taxonomy) — simple string tags
- No need for a tag management UI: inline add/remove on the watchlist entry is sufficient

### Table Stakes
- Add/remove stocks from watchlist
- See price and basic KPIs inline
- Tag stocks with free-form labels
- Filter watchlist by tag

### Differentiator
- Showing all value investor KPIs (not just price) inline in the watchlist is unusual in free trackers

**Confidence:** HIGH — these are standard watchlist patterns.

---

## Feature Detail: Value Investor KPIs

### KPIs to Display

| KPI | Full Name | What It Signals | Source |
|-----|-----------|-----------------|--------|
| P/E | Price-to-Earnings | Cheapness relative to current earnings | API (market cap / net income, or direct) |
| P/B | Price-to-Book | Cheapness relative to book value (assets - liabilities) | API |
| Dividend Yield | Annual dividend / current price | Income return | API (or calculated from dividend data) |
| Debt/Equity | Total debt / total shareholders' equity | Leverage / financial health | API |
| EV/EBITDA | Enterprise Value / EBITDA | Capital-structure-neutral valuation | API (composite calculation) |

### User Expectations

- KPIs appear on a stock detail page (and ideally inline in watchlist)
- Values are sourced from the financial data API — app does not calculate them from scratch
- Missing values (e.g., P/E for loss-making companies) should display "N/A" not blank
- Tooltips or labels explain what each KPI means (helpful for less experienced users)
- No historical charts of KPIs for v1 — just current values

### Implementation Notes

- yfinance provides all five KPIs in `info` dict: `trailingPE`, `priceToBook`, `dividendYield`, `debtToEquity`, `enterpriseToEbitda`
- EV/EBITDA can sometimes be null for foreign listings — handle gracefully
- Values should be refreshed on the same cadence as price (once per page load, cached with TTL)
- Display format: P/E and EV/EBITDA as ratios (e.g., 14.2×), P/B as ratio (e.g., 1.8×), Dividend Yield as percentage, Debt/Equity as ratio

**Confidence:** HIGH — these definitions are stable financial industry standards.

---

## Feature Detail: DCF Intrinsic Value Calculator

### What It Is

DCF (Discounted Cash Flow) is the canonical value investing valuation method. It answers: "What is this company worth today based on the cash it will generate in the future?"

The app auto-populates inputs from financial data but lets users override any assumption — this is the differentiator from a static KPI display.

### Standard DCF Formula (2-Stage Model — appropriate for a retail tool)

**Stage 1: Growth phase (typically years 1-10)**
```
FCF_year_n = FCF_0 × (1 + growth_rate)^n

# FCF_0 = starting free cash flow (auto-populated from TTM data)
# growth_rate = user-adjustable (auto-populated from analyst estimates or historical avg)
# n = 1 to growth_years (typically 10)
```

**Stage 2: Terminal value (Gordon Growth Model)**
```
Terminal_Value = FCF_year_N × (1 + terminal_growth_rate) / (discount_rate - terminal_growth_rate)

# terminal_growth_rate = assumed long-run GDP growth (typically 2-3%)
# discount_rate = WACC or required rate of return (typically 8-12%)
```

**Present value of all cash flows:**
```
PV_stage1 = SUM over n=1 to N of [FCF_year_n / (1 + discount_rate)^n]
PV_terminal = Terminal_Value / (1 + discount_rate)^N

Enterprise_Value = PV_stage1 + PV_terminal
Equity_Value = Enterprise_Value - Net_Debt + Cash
  # Net_Debt = Total_Debt - Cash_and_Equivalents

Intrinsic_Value_per_share = Equity_Value / Shares_Outstanding
Margin_of_Safety = (Intrinsic_Value - Current_Price) / Intrinsic_Value × 100%
```

### Inputs (Auto-Populated + User-Adjustable)

| Input | Auto-Populate Source | Typical Default | User Can Override |
|-------|---------------------|-----------------|-------------------|
| Free Cash Flow (TTM) | API: `freeCashflow` | From API | Yes |
| Revenue Growth Rate (Stage 1) | API: analyst estimates or 5yr historical CAGR | Varies | Yes |
| FCF Margin | API: FCF / Revenue | From API | Yes |
| Number of growth years | Fixed | 10 | Yes (5-15) |
| Discount Rate (WACC) | Fixed default | 10% | Yes |
| Terminal Growth Rate | Fixed default | 2.5% | Yes |
| Net Debt | API: `totalDebt` - `totalCash` | From API | Yes |
| Shares Outstanding | API: `sharesOutstanding` | From API | Yes (rarely needed) |

**Note:** Many DCF tools use a simpler approach: auto-populate FCF from TTM data, apply a user-adjustable growth rate for N years, then add terminal value. The above is the standard two-stage model — it is more accurate but requires more inputs. For a retail value investor tool, providing sensible defaults for discount rate (10%) and terminal growth (2.5%) reduces the cognitive load to just two key questions: "What is the FCF?" and "How fast will it grow?"

### User-Facing Output

- Intrinsic value per share (large, prominent)
- Margin of safety percentage (with color: green if price < intrinsic value, red if not)
- Sensitivity table: intrinsic value at ±2% growth rate and ±1% discount rate (optional but highly valued by users)
- "Reset to defaults" button that re-fetches auto-populated values

### Complexity Assessment — HIGH

- Requires reliable FCF data from API (yfinance provides this, but it can be stale or missing for small-cap/foreign stocks)
- Must handle edge cases: negative FCF, negative equity, missing net debt data
- UI for the calculator needs clear labels and reasonable defaults to avoid confusion
- The sensitivity table is MEDIUM complexity but significantly increases user value

**Confidence:** HIGH for the formula (standard finance textbook). MEDIUM for API data availability for all global exchanges (yfinance is less reliable for some smaller foreign listings).

---

## Feature Detail: Dividend Tracking

### Two Distinct Sub-Features

**1. Historical dividends received**
- Users manually log dividends they have received (or the app can suggest based on API dividend history × shares held at ex-dividend date)
- Record: stock, date, amount per share, total received, depot it belongs to
- View: table of dividend payments over time, filterable by depot/stock/year
- Summary: total dividend income per year

**2. Upcoming dividends**
- Based on current holdings, show dividends that are expected to be paid in the near future
- Sources: API provides `exDividendDate` and `dividendRate` / `dividendAmount` per stock
- Display: upcoming ex-dividend dates for stocks in user's depots, with estimated payout (shares held × dividend per share)

### Table Stakes
- Historical dividend log (manual entry)
- Upcoming dividend calendar from holdings (derived from API + transaction log)
- Total dividend income per year (summary card)

### Differentiator
- Showing upcoming dividends integrated with current holdings (so user knows "I will receive approximately X on date Y") is not standard in free trackers

### Anti-Feature Warning
- Automated dividend detection (automatically recording received dividends) requires broker integration — out of scope. Manual logging with suggested amounts is the right approach.

### Implementation Notes
- yfinance provides `exDividendDate`, `dividendRate`, `lastDividendValue`, `lastDividendDate` in the `info` dict
- For historical dividend schedule, yfinance `.dividends` returns a time series of dividend per share
- Upcoming calculation: if `exDividendDate` is in the future, and user holds shares in that stock, project the payout
- Dividend income is separate from capital gains — show separately in depot summary

**Confidence:** HIGH for the feature design. MEDIUM for API reliability (yfinance dividend data is good for US stocks, variable for international).

---

## Feature Dependencies

```
[Auth / User Accounts]
    └──required by──> [Multi-Depot Management]
                           └──required by──> [Transaction Log]
                                                └──required by──> [Holdings View]
                                                └──required by──> [Cost Basis / P&L]
                                                └──required by──> [Performance Graph]
                                                └──required by──> [Dividend Tracking (upcoming)]

[Stock Data / API Integration]
    └──required by──> [KPI Display]
    └──required by──> [DCF Calculator (auto-populate)]
    └──required by──> [Watchlist (price + KPIs)]
    └──required by──> [Performance Graph (historical prices)]
    └──required by──> [Dividend Tracking (upcoming ex-dates)]

[Watchlist]
    └──enhanced by──> [KPI Display]
    └──enhanced by──> [Tagging]
    (independent of Transaction Log — stocks can be on watchlist without depot position)

[Transaction Log]
    └──enhances──> [Watchlist]
    (a stock in a depot can optionally appear on watchlist too, but no coupling required)

[Historical Price Cache]
    └──required by──> [Performance Graph]
    (without cached price history, graph is either slow or impossible)
```

### Dependency Notes

- **Auth requires nothing** — build first, everything else gates on it.
- **Transaction Log requires Multi-Depot** — transactions belong to a depot; depot must exist first.
- **Performance Graph requires Historical Price Cache** — fetching prices live on every render is too slow and will hit API rate limits; historical prices must be stored.
- **DCF Calculator requires Stock Data API** — auto-populate pulls FCF, net debt, shares outstanding from the API; no DCF without API integration.
- **Dividend Tracking (upcoming) requires Transaction Log** — the app needs to know current holdings to project upcoming dividends.
- **KPI Display and Watchlist are relatively independent** — KPIs come from the same API call as price; watchlist is its own data structure.

---

## MVP Definition

Since v1.0 is the complete build (per PROJECT.md milestone), all features are in scope. The sequencing question is about which features must be built before others can work.

### Foundation (must build first)
- [ ] Auth / user accounts — everything gates on this
- [ ] Multi-depot management — transactions belong to depots
- [ ] Stock data API integration — price, KPIs, dividends gate on this

### Core Portfolio Features (second)
- [ ] Transaction log with cost basis and P&L — core value proposition
- [ ] Holdings view per depot — derives from transaction log
- [ ] KPI display on stock pages — display layer over API data

### Enrichment Features (third)
- [ ] Watchlist with tagging — independent of depots, but needs API integration
- [ ] Dividend tracking — needs transaction log + API
- [ ] DCF calculator — needs API (FCF, net debt, shares); no transaction log dependency

### Advanced Visualization (last — highest complexity)
- [ ] Performance graph — requires transaction log + historical price cache; build last

### Defer to v1.x
- Nothing is explicitly deferred — all features are in the v1.0 milestone scope. However, the sensitivity table for DCF is a nice-to-have that can be added after the base calculator works.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Auth + multi-depot | HIGH | LOW | P1 |
| Transaction log + cost basis + P&L | HIGH | MEDIUM | P1 |
| Holdings view | HIGH | LOW | P1 |
| Stock API integration (price + KPIs) | HIGH | MEDIUM | P1 |
| KPI display (P/E, P/B, Div Yield, D/E, EV/EBITDA) | HIGH | LOW | P1 |
| Watchlist with tagging | MEDIUM | LOW | P1 |
| Dividend tracking (historical + upcoming) | MEDIUM | MEDIUM | P1 |
| DCF calculator (auto-populate + override) | HIGH | HIGH | P1 |
| Performance graph | HIGH | HIGH | P1 |
| DCF sensitivity table | MEDIUM | MEDIUM | P2 |
| Per-depot public/private visibility | MEDIUM | LOW | P1 |

**Priority key:**
- P1: Must have for launch (v1.0)
- P2: Should have, add when core is working

---

## Competitor Feature Analysis

Common free portfolio trackers for reference (behavior based on domain knowledge — confidence MEDIUM):

| Feature | Yahoo Finance Portfolio | Seeking Alpha Basic | Our Approach |
|---------|------------------------|---------------------|--------------|
| Transaction log | Yes (basic, US-only focus) | Yes | Full transaction log, global exchanges |
| Cost basis | Simple avg | Simple avg | Average cost per position |
| Performance graph | Simple gain/loss % | Line chart | Invested capital vs. market value — clearer story |
| Watchlist | Yes, unlimited | Yes | One watchlist with tags — curated, not a dump |
| P/E, P/B, Div Yield | Yes | Yes (paywalled deeper data) | All 5 KPIs visible, no paywall |
| EV/EBITDA, D/E | Buried or paywalled | Paywalled | First-class display for value investors |
| DCF calculator | No | Paywalled | Auto-populate + user override — key differentiator |
| Dividend tracking | Partial | Yes (premium) | Both historical log + upcoming calendar |
| Dark mode | Partial / OS-synced | Limited | Default dark, card-based UI |
| Self-hosted | No | No | Full data ownership |

---

## Sources

- Financial accounting principles: cost basis, P&L, average cost method — stable industry definitions (HIGH confidence)
- DCF formula: two-stage DCF with terminal value via Gordon Growth Model — standard CFA/finance curriculum (HIGH confidence)
- yfinance field names (`trailingPE`, `priceToBook`, `dividendYield`, `debtToEquity`, `enterpriseToEbitda`, `freeCashflow`, `totalDebt`, `totalCash`, `sharesOutstanding`, `exDividendDate`) — based on training knowledge of yfinance API, should be verified against current yfinance documentation before implementation (MEDIUM confidence — API fields can change between versions)
- Portfolio tracker UX patterns (watchlist, transaction table, performance graph) — synthesized from domain knowledge of common portfolio apps (MEDIUM confidence)
- Competitor feature comparison — based on general knowledge of Yahoo Finance and Seeking Alpha, not real-time verified (MEDIUM confidence)

---

*Feature research for: Value Investor Portfolio Tracker (Depot Manager)*
*Researched: 2026-02-22*
