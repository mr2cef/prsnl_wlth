# Pitfalls Research

**Domain:** Value investor portfolio tracker — free APIs, global exchanges, transaction P&L, DCF, performance graphs
**Researched:** 2026-02-22
**Confidence:** MEDIUM (training knowledge; no live web verification available — flag critical items for validation before implementation)

---

## Critical Pitfalls

### Pitfall 1: Treating Free Financial APIs as Reliable Infrastructure

**What goes wrong:**
You build the entire data layer assuming Yahoo Finance (yfinance) or Alpha Vantage free tier will be available 24/7 with consistent responses. Then Yahoo Finance changes its internal API (as it did in 2023 and again in 2024), yfinance breaks overnight, and all price data stops loading. Or Alpha Vantage's free tier returns a "Thank you for using Alpha Vantage! Our standard API call frequency is 5 calls per minute" JSON object instead of data — silently — and your UI shows stale prices with no error.

**Why it happens:**
Developers treat `yfinance` as a first-class SDK when it is actually a reverse-engineered scraper of Yahoo Finance's internal endpoints. Yahoo Finance changes these endpoints without notice. The library has broken multiple times. Similarly, free-tier APIs return error messages inside a 200 OK response body, which naive code treats as valid data.

**How to avoid:**
1. Build an abstraction layer (a "data provider" interface) from day one so you can swap providers without touching the rest of the app.
2. Never store raw API responses as facts — always validate shape and plausibility before persisting (e.g., price of 0, price of null, price that is 100x the previous price are all failure signals).
3. Cache aggressively in your own database: always serve from your cache first, fetch from API to refresh. If the API is down, the app still works with stale data.
4. Detect error-in-200-OK: check if the response is a dict with "Note" or "Information" keys (Alpha Vantage rate limit messages) or if `regularMarketPrice` is None.
5. Implement per-provider circuit breakers: if N consecutive calls fail, mark provider as degraded and stop hammering it.

**Warning signs:**
- You call the API directly from your route handlers with no caching layer.
- Your UI shows "None" or "0.00" for prices without any error indication.
- Stock detail pages fail completely when the API is slow.
- You have no fallback when the primary provider is down.

**Phase to address:** Stock Data / API Integration phase (before any feature that displays prices)

---

### Pitfall 2: Currency Conversion Ignored Until It Breaks Everything

**What goes wrong:**
You build the portfolio tracker assuming all prices are in one currency. A user holds a German stock (EUR), a Swiss stock (CHF), and a US stock (USD). The depot "total value" is calculated by summing raw prices — producing a nonsense number. P&L is calculated in the wrong currency. The performance graph shows a spike whenever EUR/USD moves, even though the underlying stock didn't move.

**Why it happens:**
Free APIs return prices in the local exchange currency (Frankfurt stocks in EUR, London in GBP, etc.) with no automatic conversion. Developers focused on the happy path test only with US stocks, then add non-US stocks later and discover the problem when numbers look wrong.

**How to avoid:**
1. Store the **transaction currency** and the **price currency** on every transaction and price record from the start. Never assume USD.
2. Pick one "display currency" per depot (user-configurable) and convert everything to it at display time using cached FX rates.
3. Source FX rates from the same free APIs (Yahoo Finance provides EURUSD=X, GBPUSD=X ticker symbols) and cache them with the same TTL as stock prices.
4. Always display the original currency alongside the converted value in the UI.
5. Design the database schema with `currency` columns from day one — retrofitting this is a painful migration.

**Warning signs:**
- Your `Price` model has no `currency` field.
- Your `Transaction` model has no `currency` field.
- You're summing values across holdings without a conversion step.
- Tests use only US-listed ticker symbols.

**Phase to address:** Database schema phase (before any transaction or price data is modeled)

---

### Pitfall 3: Cost Basis Calculation Gets Wrong When Stock Splits Happen

**What goes wrong:**
A user bought 10 shares of a stock at $100 each (cost basis: $1,000). The stock does a 4:1 split. Now they have 40 shares worth $25 each. But the transaction log still shows "10 shares @ $100." The P&L calculation shows a massive fake loss — current value $1,000 vs. cost basis $1,000 looks fine, but the quantity and per-share numbers are wrong. For FIFO/LIFO calculations, the pre-split lots are used with post-split quantities, destroying accuracy.

**Why it happens:**
Developers log only explicit buy/sell transactions. Stock splits, reverse splits, spin-offs, and rights issues are "corporate actions" that adjust share count and historical price without being a buy or sell. Free APIs may or may not deliver split history. yfinance provides `splits` data but it requires explicit fetching and historical price data is already split-adjusted by default — creating a mismatch if you mix adjusted and unadjusted data.

**How to avoid:**
1. Decide early: use **split-adjusted prices throughout** (recommended for simplicity) OR store split events and adjust manually. Never mix the two.
2. If using split-adjusted prices, store the split-adjusted cost basis at transaction time, OR fetch split history and apply retroactively.
3. Add a `corporate_action` transaction type (in addition to buy/sell) to the transaction schema so splits can be recorded.
4. When displaying "shares owned," always derive it from the transaction log plus any corporate action adjustments — never store it as a single mutable counter.
5. Test with stocks that have historical splits (Apple, Tesla, NVIDIA all have well-known split histories).

**Warning signs:**
- Your transaction schema has only `BUY` and `SELL` types.
- You never fetch `stock.splits` from yfinance.
- Your "shares owned" is a simple SUM of buy quantities minus sell quantities with no split adjustment.
- Historical P&L graphs show sudden discontinuities at split dates.

**Phase to address:** Transaction logging phase (schema design before any P&L calculation)

---

### Pitfall 4: Performance Graph Requires Historical Snapshots (Rarely Built Correctly First Time)

**What goes wrong:**
The performance graph is supposed to show "invested capital vs. current market value over time." Developers build the current-value calculation correctly, then realize the graph requires knowing what the portfolio was worth on every historical date. This means historical prices for every holding on every date. Free APIs have limited historical data resolution, rate limits that make bulk historical fetches expensive, and non-US exchanges often have gaps or entirely missing data.

**Why it happens:**
The "graph" feature looks simple in the UI — just a line chart. But it requires either: (a) storing daily portfolio snapshots in the database as they happen (which means the graph builds up over time and is empty for new users), or (b) reconstructing history by replaying all transactions against historical prices (which requires bulk historical price data and is API-intensive).

**How to avoid:**
1. Choose the **snapshot approach**: run a daily job that records `(depot_id, date, invested_capital, market_value)` for every depot. The graph only covers dates since the user started using the app.
2. Accept that new depots will have an empty or short graph — communicate this to users ("Graph builds up over time").
3. Do NOT attempt to reconstruct years of historical performance from free APIs — this will hit rate limits, take hours to compute, and produce inaccurate results for non-US stocks.
4. Run the snapshot job off-peak (nightly cron), not on every page load.
5. Store snapshots in a simple time-series table: `depot_snapshots(depot_id, date, invested_capital, market_value, currency)`.

**Warning signs:**
- You plan to compute the graph by replaying transactions against historical prices on every page load.
- You expect yfinance's `history()` to return complete multi-year daily data for all global exchanges (it won't for many).
- You have no scheduled job infrastructure in your architecture.
- The graph feature is planned before the daily snapshot mechanism.

**Phase to address:** Performance graph phase — but snapshot infrastructure must be built in the core architecture phase

---

### Pitfall 5: DCF Calculator Uses Wrong Discount Rate Defaults

**What goes wrong:**
The DCF calculator is auto-populated from financial data. The developer picks a default WACC of 10% because "that's roughly market return." A user runs DCF on a European utility stock with a 2% yield and very low risk — the 10% WACC makes it look massively overvalued. Another user runs it on a high-growth tech stock where 10% is too low. The results are misleading and users either distrust the tool or, worse, trust wrong intrinsic value estimates.

**Why it happens:**
DCF is sensitive to the discount rate. There is no universal "correct" default. WACC should be company-specific (cost of equity + cost of debt, weighted). Free APIs don't provide WACC directly. Developers either hardcode a single default or use a simplified CAPM estimate that doesn't account for non-US risk-free rates.

**How to avoid:**
1. Make the discount rate **prominently user-adjustable** — it is not a detail, it is the most important input.
2. Use a conservative default range (8-12%) with a clear label: "Assumed discount rate (adjust for your required return)."
3. Show sensitivity: display intrinsic value at discount_rate ± 2% alongside the main estimate, so users see how sensitive the result is.
4. Use country-appropriate risk-free rate if you can: US 10Y Treasury for US stocks, German Bund for European stocks. Or simply document that the risk-free rate assumption is US-centric.
5. Clearly label all DCF outputs as "estimates based on assumptions" — not as precise intrinsic values.
6. The terminal growth rate default should be ≤ 3% (roughly long-run GDP growth). Defaulting to 5%+ produces absurdly optimistic results.

**Warning signs:**
- DCF outputs are presented without displaying the input assumptions.
- There is a single hardcoded discount rate with no adjustment UI.
- Terminal growth rate defaults to the historical revenue growth rate (which can be 20%+, producing nonsense).
- DCF intrinsic value is displayed without confidence intervals or sensitivity ranges.

**Phase to address:** DCF calculator phase

---

### Pitfall 6: Free API Fundamental Data Is Incomplete or Wrong for Non-US Stocks

**What goes wrong:**
P/E, P/B, EV/EBITDA display fine for S&P 500 stocks. For Frankfurt-listed stocks, Tokyo-listed stocks, or smaller exchanges, yfinance returns `None` for most fundamental fields. Alpha Vantage free tier covers mostly US stocks. Financial Modeling Prep free tier covers global stocks but with strict call limits (250 calls/day). The KPI cards show empty or "N/A" for most non-US holdings, which is the opposite of useful.

**Why it happens:**
Developers test with Apple, Microsoft, Google. Then a user adds a German mid-cap and everything is blank. Free data providers prioritize US market coverage. Non-US fundamentals require separate data sources (e.g., Morningstar, Refinitiv) that are not free.

**How to avoid:**
1. Build KPI cards to gracefully degrade: show available fields, clearly mark missing fields as "Data unavailable" rather than blank or 0.
2. Do not require KPI data to be complete — allow stocks to be tracked even when fundamentals are missing.
3. For non-US stocks, supplement with the exchange's own reported data where the user can enter it manually ("override" fields).
4. Document the data coverage gap in the UI ("Fundamentals coverage is best for US-listed stocks").
5. Consider a hybrid approach: use FMP for fundamentals (250 calls/day is enough for a small user group if cached aggressively), yfinance for prices.

**Warning signs:**
- KPI cards crash or throw exceptions when fundamental fields are None.
- You display 0 instead of "N/A" for missing fundamentals (a P/E of 0 is actively misleading).
- You test your KPI display only with large-cap US stocks.
- There's no caching for fundamental data (fundamentals change quarterly, not daily — 24-hour cache is fine).

**Phase to address:** Stock KPI display phase

---

### Pitfall 7: Auth Becomes a Liability on a Self-Hosted App

**What goes wrong:**
You implement a simple username/password auth. No account lockout. No brute-force protection. The app is exposed on the internet for the "small group of friends" — and a bot discovers it and brute-forces credentials. Or: you implement sessions without CSRF protection. Or: password reset emails are never configured because "we know each other and can share passwords." Six months later the app is running fine but has no recovery path when a user forgets their password.

**Why it happens:**
For a small trusted group, security feels like over-engineering. But "self-hosted on the internet" + "no security measures" = easy target regardless of how small the group is.

**How to avoid:**
1. Use an established auth library (e.g., Lucia, NextAuth/Auth.js, or better-auth) rather than rolling your own — they include CSRF protection, secure session handling, and rate limiting by default.
2. Implement account lockout (5 failed attempts → 15-minute lockout) from day one.
3. If you skip email verification (reasonable for a closed group), have a clear admin-side account management path (admin can reset passwords).
4. Use `httpOnly` and `Secure` cookie flags on session tokens.
5. Run behind HTTPS only — do not expose plain HTTP to the internet.
6. Consider IP allowlisting as an additional layer for a truly closed group.

**Warning signs:**
- You are writing your own session management code.
- There is no rate limiting on the login endpoint.
- Passwords are stored with MD5 or SHA-256 without bcrypt/argon2.
- The app is reachable on HTTP without redirect to HTTPS.

**Phase to address:** Authentication phase (first milestone)

---

### Pitfall 8: Dividend Tracking Confuses "Dividends Received" with "Upcoming Dividends"

**What goes wrong:**
The feature spec says "dividend tracking: log historically received dividends + show upcoming dividends from holdings." These are two fundamentally different data sources. "Historically received" is a user transaction (they tell the app when they received a dividend). "Upcoming dividends" is prediction data from an API (ex-dividend date, payment date, estimated amount). Mixing them in the same UI without distinguishing the source causes confusion: users don't know if the figure shown is actual or estimated.

**Why it happens:**
The feature sounds unified but requires separate data flows. The free API data for upcoming dividends is also unreliable — upcoming dividend data from yfinance is often delayed, missing, or only available for US stocks.

**How to avoid:**
1. Keep two separate data models: `DividendReceived` (user-entered, actual amount, actual date) and `DividendForecast` (API-sourced, estimated amount, ex-date).
2. Clearly label each in the UI — never combine them in the same sum without indicating the source.
3. For upcoming dividends, clearly mark amounts as "estimated" and dates as "ex-dividend date" (not payment date, which is 2-4 weeks later).
4. Do not rely on free APIs for reliable upcoming dividend data for non-US stocks — this coverage is very sparse.
5. Consider allowing users to manually enter upcoming dividend expectations for stocks where API data is missing.

**Warning signs:**
- A single "dividends" table that mixes received and forecasted.
- Upcoming dividend data displayed with the same confidence as historical received data.
- You test upcoming dividend display only with US-listed dividend stocks.

**Phase to address:** Dividend tracking phase

---

### Pitfall 9: Scope Creep From "Value Investing Features"

**What goes wrong:**
You're building a value investor tool. Value investors love data. The feature list expands continuously: add Graham Number, add Shiller P/E, add historical EPS trend, add debt maturity schedule, add management discussion analysis, add news feed, add earnings calendar... Each individual addition seems small. The v1.0 delivery date slips from 3 months to 12 months. The core transaction tracking (the most valuable feature) still has bugs while advanced KPIs are being added.

**Why it happens:**
Value investing has an enormous universe of analytical frameworks. Each one is individually compelling. The developer shares the intellectual interest and keeps adding "just one more metric."

**How to avoid:**
1. Lock the KPI list for v1.0: P/E, P/B, Dividend Yield, Debt/Equity, EV/EBITDA — that's it. No additions without removing one.
2. Treat DCF as a standalone tool, not a permanent data display — a user opens it, adjusts parameters, gets an estimate, closes it.
3. "Watchlist with tags" is a complexity magnet — keep it simple: stocks + tags, no nested tags, no tag hierarchies.
4. Defer everything that requires a new external data source to v2.0.
5. Build a simple "feature request" note in `.planning/` where ideas go to be evaluated later — not directly into the backlog.

**Warning signs:**
- The feature list is growing faster than features are being completed.
- You are researching data sources for KPIs that aren't in the original spec.
- "Just one more metric" is a phrase being used.
- Phase 1 is still incomplete while Phase 3 work has started.

**Phase to address:** Every phase — enforce at planning time, not during execution

---

### Pitfall 10: Historical Price Data Gaps for Non-US Exchanges

**What goes wrong:**
When building the performance graph or reconstructing historical P&L, you fetch historical prices for each holding. For US stocks, yfinance provides complete daily data going back 20+ years. For Frankfurt (XETRA), Tokyo, Hong Kong, or smaller exchanges, you get data but with gaps: missing days (some are not market holidays), different trading hours reflected in timestamps, and prices in local currency with no FX history aligned to those dates.

**Why it happens:**
yfinance's historical data quality varies enormously by exchange. The library uses Yahoo Finance's internal data, which itself has gaps for non-US markets. Developers discover this only when they look at actual data for specific stocks.

**How to avoid:**
1. Test your data fetching with at least one stock from each major exchange you intend to support before building the graph feature.
2. Build gap tolerance into your snapshot system: if a price is missing for a date, use the last known price (carry-forward).
3. Do not use historical price reconstruction as the primary graph approach — use daily snapshots instead (see Pitfall 4).
4. Document the supported exchange coverage explicitly so users have correct expectations.

**Warning signs:**
- You've only tested with NYSE/NASDAQ-listed stocks during development.
- Your performance graph calculation assumes price data exists for every calendar day.
- You have no handling for None/NaN in historical price arrays.

**Phase to address:** Performance graph / snapshot architecture phase

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Call API directly from route handlers (no cache) | Fast to build | Every page load hits rate limit; app breaks when API is down | Never — always cache |
| No currency field on Price/Transaction | Simpler schema | Complete rewrite when non-US stocks are added | Never — add from day one |
| Compute P&L from raw transaction sum | Simple math | Breaks with splits, corporate actions | Never for a financial app |
| Single hardcoded discount rate in DCF | Quick to build | Misleading results for all non-average stocks | Never — must be adjustable |
| Skip daily snapshot job, reconstruct graph on-demand | No infrastructure needed | Rate limit exhaustion, slow pages, inaccurate for non-US | Never for this approach |
| Store "shares owned" as a mutable counter | Simple DB reads | Corrupts with any transaction bug; can't reconstruct history | Never — derive from transaction log |
| Display 0 when fundamental data is missing | No null handling needed | Actively misleading (P/E of 0 means infinite valuation) | Never — always show "N/A" |
| Roll your own session management | Full control | Missing CSRF, timing attacks, session fixation bugs | Never — use auth library |
| Merge upcoming and received dividends into one model | Simpler schema | Users can't trust which data is actual vs. estimated | Never — separate models required |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| yfinance (Python) | Treat `None` fields as valid data; call for every request | Validate all fields; cache responses in DB; circuit-break on failures |
| Alpha Vantage free tier | Not detecting rate-limit JSON responses (200 OK with error message) | Check for "Note" / "Information" keys in response before parsing as data |
| FMP free tier | Exceeding 250 calls/day by fetching fundamentals per-page-view | Cache fundamentals per stock for 24h; batch-fetch on schedule |
| Yahoo Finance FX rates (EURUSD=X) | Fetching FX on every price display | Cache FX rates for 1h; fetch alongside stock prices in same batch |
| yfinance `history()` | Mixing adjusted and unadjusted prices (creates split discontinuities) | Pick one; use `auto_adjust=True` consistently throughout |
| yfinance ticker symbols for non-US | Using wrong exchange suffix (Frankfurt needs `.DE`, not `.F` or no suffix) | Validate ticker + exchange suffix at transaction entry time; test each exchange |
| yfinance fundamental data | Fields like `forwardPE`, `bookValue` being None for non-US stocks | Graceful None handling on every KPI field; never chain attribute access without guard |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Fetching fresh API data on every depot page load | Page loads take 5-30 seconds; rate limits hit daily | Cache in DB; serve stale-while-revalidate | From the first real user |
| Computing portfolio market value in Python/application layer with N API calls | O(N) API calls per page where N = number of holdings | Store last known price in DB; update via scheduled job | At 10+ holdings |
| Generating performance graph from transaction replay + historical prices | Minute-long page loads; API timeouts | Pre-computed daily snapshots | From first graph render |
| Loading all transactions for P&L in a single query without pagination | Slow queries for users with 100+ transactions | Index on depot_id; paginate transaction list | At ~200 transactions |
| Fetching fundamentals fresh for every stock in a watchlist view | N API calls per watchlist load | Cache fundamentals in DB with 24h TTL | At 10+ watchlist stocks |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| No brute-force protection on login | Account takeover for any user in the group | Rate limit login endpoint: 5 attempts → 15-minute lockout |
| HTTP without HTTPS on a server exposed to internet | Credentials transmitted in plaintext | Enforce HTTPS; HTTP → HTTPS redirect; HSTS header |
| Storing passwords with weak hashing (MD5, SHA256, plain bcrypt without work factor increase) | Credential database dump → cracked passwords | Use argon2id or bcrypt with cost factor ≥ 12 |
| Depot visibility enforced only in UI (not in queries) | User modifies request to see another user's private depot | Enforce privacy in every DB query, not just UI routing |
| No CSRF protection on state-changing endpoints | Forged requests from external site cause unintended transactions | Use established auth library with CSRF built-in |
| API keys for financial data stored in frontend code | API key exposed to browser; abused by anyone who visits the app | All API calls to financial APIs must be server-side only |
| Financial data served without authentication on "public depot" routes | Overly permissive public access | Public depots: read-only, no personal data exposed; all write operations require auth |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Displaying N/A for every KPI on non-US stocks with no explanation | Users think the app is broken | Show "Data unavailable for this exchange" with context |
| P&L shown without making cost basis methodology explicit | Confusion when numbers don't match broker statements | Display "Average cost method" or chosen method as a label |
| Performance graph empty for new users with no explanation | Users think the graph is broken | Show "Graph builds over time from today forward" placeholder message |
| DCF intrinsic value shown without showing inputs | Users trust a black-box number | Always show key DCF inputs (growth rate, discount rate, years) alongside the output |
| Currency mixed in depot totals without conversion | Nonsense totals that users can't trust | Show totals only when all values are in the same currency, or make conversion explicit |
| Transaction entry with no ticker validation | Users enter wrong tickers (typos, wrong exchange) and don't notice | Validate ticker against API at entry time; show stock name for confirmation |
| Watchlist and depot are separate but the UI makes this confusing | Users add to watchlist thinking it's tracked in a depot | Clear visual distinction between watchlist (monitoring) and depot (ownership) |

---

## "Looks Done But Isn't" Checklist

- [ ] **Transaction P&L:** Cost basis looks correct with simple buys — verify with a sell, then another buy, then check FIFO ordering is correct
- [ ] **Currency handling:** Depot total looks right for US stocks — verify that a EUR-denominated stock shows the correct converted value, not the raw EUR number
- [ ] **Stock splits:** Share count and P&L look right — verify using a stock with a known historical split (e.g., Apple 4:1 in 2020)
- [ ] **API data fallback:** KPI cards display — verify what happens when you disconnect from the internet or the API returns 500
- [ ] **Non-US fundamentals:** KPIs display for Apple — verify what happens for a Frankfurt-listed stock (expect many N/A fields, should not crash)
- [ ] **DCF calculator:** Intrinsic value displays — verify the terminal value formula, not just the discounted cash flow sum
- [ ] **Performance graph:** Graph shows for established user — verify that a brand-new depot shows a useful placeholder, not an empty chart or error
- [ ] **Private depot isolation:** Private depot is hidden from depot owner's view in private mode — verify by logging in as a different user and confirming depot is not visible OR accessible via direct URL
- [ ] **Dividend data clarity:** Upcoming dividends display — verify the displayed dates and amounts are clearly marked as "estimated" not "confirmed"
- [ ] **Rate limit handling:** KPIs load normally — verify what happens when you simulate an API rate limit response (mock the 429 or the Alpha Vantage "Note" JSON)

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| No currency fields (schema without currency) | HIGH | Add currency columns with migration; audit all P&L calculations; potentially re-enter transactions |
| Wrong DCF formula | LOW | Fix formula; results update on next calculation; add test cases |
| No API caching layer | MEDIUM | Add cache table/Redis; wrap all API calls in cache-first logic; no data loss but significant refactor |
| Shares owned stored as counter (not derived) | HIGH | Reconstruct from transaction log; may have data integrity issues; add recalculation job |
| Mixed adjusted/unadjusted price data | HIGH | Identify which prices are which; rebuild price history table; may require re-fetching all historical data |
| Missing split handling | MEDIUM | Add corporate_action transaction type; replay known splits; verify against current share counts |
| Auth rolled manually without CSRF | MEDIUM | Replace with established auth library; session migration; user re-login required |
| Graph as on-demand historical reconstruction | MEDIUM | Build snapshot job; graph empty until snapshots accumulate; acceptable for v1.0 reset |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Unreliable free API — no abstraction or cache | Phase: Stock Data / API Integration | API provider can be swapped without changing business logic; cache-first verified with mock API |
| Missing currency fields | Phase: Database Schema (first phase) | Every Price and Transaction record has a currency field |
| Stock split / corporate action blindspot | Phase: Transaction Logging | Transaction schema has corporate_action type; P&L tested with split-adjusted vs. raw comparison |
| Performance graph requires snapshots | Phase: Core Architecture | Daily snapshot job exists before graph feature is built |
| DCF wrong defaults or formula | Phase: DCF Calculator | Formula verified against known example; discount rate is adjustable in UI |
| Non-US fundamental data is sparse | Phase: Stock KPI Display | All KPI fields handle None gracefully; N/A displayed correctly for Frankfurt test stock |
| Auth without rate limiting or CSRF | Phase: Authentication | Brute-force protection verified; CSRF tested; HTTPS enforced |
| Dividend model conflates received vs. forecasted | Phase: Dividend Tracking | Two separate data models; UI clearly distinguishes actual vs. estimated |
| Scope creep from value investing features | Every phase | Feature list is locked before phase planning; no additions without explicit decision |
| Historical price gaps for non-US | Phase: Performance Graph | Gap-fill (carry-forward) implemented; tested with Frankfurt-listed stock price history |

---

## Sources

- Training knowledge on yfinance library behavior, Yahoo Finance API instability history (2023–2024 breaking changes). **Confidence: MEDIUM** — verify against current yfinance GitHub issues before implementation.
- Training knowledge on Alpha Vantage rate limiting and error response format (200 OK with JSON error message). **Confidence: MEDIUM** — verify current response format from Alpha Vantage documentation.
- Training knowledge on FMP (Financial Modeling Prep) free tier limits (250 calls/day). **Confidence: LOW** — verify current free tier limits from FMP documentation, as they change frequently.
- Training knowledge on DCF modeling best practices, value investing frameworks, terminal value calculation. **Confidence: HIGH** — mathematical/financial knowledge, not API-dependent.
- Training knowledge on portfolio accounting: cost basis methods, corporate action handling, currency conversion requirements. **Confidence: HIGH** — accounting standards, not technology-dependent.
- Training knowledge on auth security: argon2id, bcrypt cost factors, CSRF, HTTPS enforcement. **Confidence: HIGH** — well-established security practices.

**Note on research limitations:** WebSearch, WebFetch, and Brave Search were unavailable during this research session. All findings are based on training knowledge (cutoff: August 2025). Before implementation, independently verify:
1. Current yfinance API stability and supported exchanges — check GitHub issues
2. Current FMP free tier call limits — check FMP pricing page
3. Current Alpha Vantage rate limit response format — check their documentation
4. Whether any new free financial data providers have emerged in 2025–2026

---
*Pitfalls research for: Value investor portfolio tracker (Depot Manager v1.0)*
*Researched: 2026-02-22*
