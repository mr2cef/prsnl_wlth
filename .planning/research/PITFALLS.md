# Pitfalls Research

**Domain:** Value investor portfolio tracker — v1.1 analytics additions (KPIs, DCF, performance graph, dividend calendar, watchlist) on top of shipped Next.js 16 / SQLite / yahoo-finance2 v3 stack
**Researched:** 2026-02-25
**Confidence:** HIGH for architectural and financial domain knowledge; MEDIUM for yahoo-finance2 v3 API behavior specifics (verify against library source before implementation)

---

## Critical Pitfalls

### Pitfall 1: Performance Graph Built as On-Demand Historical Reconstruction

**What goes wrong:**
The performance graph ("invested capital vs. market value over time") appears to be a straightforward chart. The naive implementation fetches historical prices for every holding for every past date, replays the transaction log against them, and computes historical market values on request. This hits yahoo-finance2's rate limits within minutes for a depot with 10+ holdings, takes 10-30 seconds to render, fails silently for non-US exchange tickers where historical data has gaps, and produces a blank or broken chart on every page load.

**Why it happens:**
The graph looks like a display problem. Developers reach for the existing `getCachedQuote` pattern and add a date parameter. The problem is not display — it is data architecture. Historical portfolio value requires N tickers × M dates of price data, plus correct transaction-log replay at each date. That is O(N×M) API calls, not O(1).

**How to avoid:**
Use the `DepotSnapshot` table that already exists in the schema. Run a nightly cron job (croner is already installed) that records `(depotId, date, investedCapital, marketValue, currency)` for every depot. The graph reads only from this table — zero API calls at render time. Accept that new depots will have a short graph that grows over time. Show a placeholder ("Graph builds from today forward") for depots with fewer than 2 snapshots. The snapshot job reads from `PriceCache` for current prices — do not call yahoo-finance2 inside the snapshot job either; use the existing cache-first service.

**Warning signs:**
- Graph calculation calls `getCachedQuote` or `yf.history()` per holding per date
- Graph page load takes more than 500ms
- No croner/cron job exists for depot snapshots
- Graph implementation starts before snapshot job is wired

**Phase to address:** Performance graph phase — but snapshot cron job must be wired in the same phase or earlier; do not defer it

---

### Pitfall 2: DCF Calculator Treats Missing FCF as Zero

**What goes wrong:**
The DCF formula requires Free Cash Flow (FCF) as the base input. `FundamentalsCache.freeCashFlow` is `BigInt?` — nullable. For non-US stocks, for REITs, for financial companies (banks, insurers where FCF is not meaningful), and sometimes for small-cap US stocks, yahoo-finance2 returns null for `freeCashflow`. If the DCF calculator receives null and treats it as 0, the formula outputs an intrinsic value of $0 per share, which is displayed as fact. A user sees "intrinsic value: $0.00" for Allianz SE and concludes the tool is broken — or worse, trusts it.

**Why it happens:**
The `DcfOverride` table already exists and supports full manual override, but the auto-populate path pulls from `FundamentalsCache` which has nulls. Developers write the happy path (FCF exists) first and add null handling later — but "later" doesn't happen before shipping.

**How to avoid:**
The DCF calculator must have two distinct states: "auto-populated" (FCF from cache, prominently shown) and "manual entry required" (FCF is null, show a message: "Free cash flow data unavailable for this ticker — enter manually to calculate"). Never proceed to a DCF result when FCF is null or zero without explicit user confirmation of the zero value. The `DcfOverride` row for (userId, ticker) is the save target in both cases. Show all input assumptions alongside every output: FCF, growth rates, discount rate, terminal growth rate, projection years.

**Warning signs:**
- DCF output displays when `FundamentalsCache.freeCashFlow` is null
- No "data unavailable" state in the DCF UI
- DCF result shown without displaying the input assumptions that produced it
- Terminal growth rate defaults above 3% (produces absurdly optimistic results)

**Phase to address:** DCF calculator phase

---

### Pitfall 3: KPI Display Shows 0 Instead of N/A for Null Fundamentals

**What goes wrong:**
`FundamentalsCache` has all KPI fields as `Decimal?` / `BigInt?` (nullable). When a ticker has no data for a field — common for European and Asian mid-caps — the field is null. If the KPI component does not explicitly handle null and instead falls through to a default number (e.g., TypeScript `?? 0`), it displays P/E: 0.00. A P/E of 0 implies infinite earnings per dollar of stock price: the opposite of what no-data means. EV/EBITDA of 0 is equally meaningless. This actively misleads value investors.

**Why it happens:**
TypeScript's `Prisma.Decimal | null` pattern is correctly typed, but component authors reach for `value?.toFixed(2) ?? '0.00'` as a quick fallback. The `?? '0.00'` is the bug. The correct fallback is `?? 'N/A'`.

**How to avoid:**
Write a single `formatKpi(value: Prisma.Decimal | null | undefined, decimals: number): string` utility that returns `'N/A'` for null/undefined and the formatted number otherwise. Use this function everywhere KPIs are displayed — no inline fallbacks. Add a tooltip or footnote explaining "N/A = data not available from Yahoo Finance for this ticker." Test the KPI display with at least one German stock (e.g., ALV.DE) and one Japanese stock (e.g., 7203.T) before shipping.

**Warning signs:**
- KPI component has `?? 0` or `?? '0.00'` as a fallback for Decimal fields
- P/E, P/B, EV/EBITDA display "0.00" for non-US tickers
- No `formatKpi` utility function exists
- KPI display only tested with AAPL, MSFT, GOOGL

**Phase to address:** KPIs phase (first analytics phase)

---

### Pitfall 4: Dividend Calendar Conflates Received Dividends with Upcoming API Data

**What goes wrong:**
The schema has a `Dividend` table with a `source` field ("received" | "announced"). The dividend calendar feature is intended to show upcoming dividends from current holdings and API data. If the calendar UI does not visually distinguish "received" (user-entered fact) from "announced" (API-sourced estimate), users cannot tell whether the $0.85 shown is money they already received or a future estimate. Worse, if upcoming dividend amounts are summed into portfolio income figures, estimates are treated as realized income.

**Why it happens:**
Both use the same `Dividend` table. It feels natural to query them together and display them in one list. The distinction matters deeply to users but feels like a UI detail to developers.

**How to avoid:**
Always filter by `source` explicitly in queries. Never mix "received" and "announced" in aggregate totals. In the calendar UI: received dividends show with a confirmed indicator (e.g., "Received" badge, green); announced dividends show with an estimate indicator (e.g., "Upcoming (estimated)" badge, yellow/muted). The `payDate` field on Dividend is nullable — do not display it as "payment date" when null; show "Pay date TBD." For non-US stocks, yahoo-finance2's `quoteSummary` upcoming dividend coverage is sparse; show "No upcoming dividend data" rather than an empty calendar row.

**Warning signs:**
- Query fetches `Dividend` table without filtering on `source`
- Calendar shows a combined income total that includes "announced" amounts
- Null `payDate` displayed as a date (e.g., epoch or "01 Jan 1970")
- No visual distinction between received and announced in the UI

**Phase to address:** Dividend calendar phase

---

### Pitfall 5: Performance Graph Snapshot Ignores Multi-Currency Holdings

**What goes wrong:**
`DepotSnapshot` has a `currency` field (the depot's display currency). The snapshot job must convert all holding values to the depot currency before summing. The `Transaction` table has `currency` and `fxRate` fields — cost basis is stored in transaction currency. The `PriceCache` table has a `currency` field — prices are in the stock's local exchange currency. If the snapshot job sums raw prices without FX conversion, a EUR depot holding USD and CHF stocks produces a snapshot value mixing three currencies, making the graph line meaningless and jumping erratically on FX moves.

**Why it happens:**
The existing `DepotPage` also has this problem — `totalMarketValue` computation on line 119-129 of the current depot page sums raw prices without FX conversion. The snapshot job will copy this pattern if not explicitly designed to handle multi-currency.

**How to avoid:**
At snapshot time, for each holding: look up `PriceCache.currency` for the stock. If it differs from the depot's display currency, fetch an FX rate (using the same `getCachedQuote` pattern for tickers like `EURUSD=X`). Store the FX-converted value in the snapshot. If FX data is unavailable for a pair, log a warning and omit that holding from the snapshot rather than summing in the wrong currency. Accept that graph accuracy degrades gracefully when FX data is missing. In a future phase, expose the currency assumption in the graph UI.

**Warning signs:**
- Snapshot job sums `PriceCache.close` values directly without checking `PriceCache.currency`
- Snapshot job does not reference `Transaction.fxRate` for invested capital conversion
- No FX rate lookup in the snapshot calculation
- Graph line spikes when EUR/USD moves even though the user made no trades

**Phase to address:** Performance graph phase

---

### Pitfall 6: Watchlist Fundamentals Trigger N Uncached API Calls

**What goes wrong:**
The watchlist page shows KPIs (P/E at minimum) for every entry. If the user has 20 watchlist items, the page calls `getCachedFundamentals()` 20 times in parallel. Each call checks `isFundamentalsStale()` — a DB query — then potentially calls yahoo-finance2. With a 7-day fundamentals TTL, this is usually a cache hit. But on first load for each ticker, or after the TTL expires, all 20 calls go to yahoo-finance2 simultaneously. Yahoo-finance2 (which wraps Yahoo Finance's internal endpoints) may throttle or return errors for burst requests from a single IP. The watchlist page shows blank KPIs for half the tickers.

**Why it happens:**
`getCachedFundamentals` is already a cache-first function, but the existing usage (depot page) has at most 10-15 tickers. A watchlist may have 30-50 tickers. The burst pattern is qualitatively different.

**How to avoid:**
Do not call `getCachedFundamentals` for all watchlist tickers in parallel in the page's RSC render. Instead: (1) read all `FundamentalsCache` records for watchlist tickers in a single Prisma query (one DB round trip); (2) identify which are stale; (3) refresh stale ones via the nightly job, not on page load. The watchlist page should always serve from cache, never trigger live API calls. Accept that fresh-to-cache tickers show "Data loading" until the next nightly refresh. Alternatively, add a manual "refresh" server action that refreshes one ticker at a time on user request.

**Warning signs:**
- Watchlist page calls `getCachedFundamentals()` in a `Promise.all()` over all entries
- First watchlist page load for a user with 20+ entries takes 15+ seconds
- Logs show multiple simultaneous yahoo-finance2 calls from the same page load
- No single-query read path for all watchlist tickers' fundamentals

**Phase to address:** Watchlist phase

---

### Pitfall 7: DCF Override Not Tied to fundamentalsCache fetchedAt — Stale Defaults Silently

**What goes wrong:**
`DcfOverride` stores user-adjusted values per (userId, ticker). The auto-populate path reads from `FundamentalsCache`. When the fundamentals are refreshed (new quarterly earnings, FCF changes), the `DcfOverride` row still exists with the user's old manually-entered values. The user has no way to know the underlying data changed. Worse: if the auto-populate path reads `DcfOverride` first and never shows what the fresh API data says, the user's DCF model silently diverges from reality.

**Why it happens:**
Saves are correct (user overrides persist). But there is no concept of "the data changed since you last saved — here is what the API now says vs. what you have saved."

**How to avoid:**
Always show two values side by side in the DCF UI: "From API" (current `FundamentalsCache` value) and "Your value" (from `DcfOverride` if it exists). Add a "Reset to latest data" button that clears the override for a field (sets it to null in `DcfOverride`). When the DCF is calculated, log in the output which inputs came from API vs. user override. Do not auto-update `DcfOverride` on fundamentals refresh — user overrides are intentional and must be changed explicitly.

**Warning signs:**
- DCF UI shows only the `DcfOverride` value with no comparison to current API data
- No "reset to API data" action per field
- DCF result shown without indicating which inputs are user-overridden vs. API-sourced

**Phase to address:** DCF calculator phase

---

### Pitfall 8: Charting Library Added Without Dark Mode / RSC Boundary Planning

**What goes wrong:**
No charting library is currently installed. Adding one for the performance graph (Recharts is the standard choice for React) requires: (1) the library works in a React 19 / Next.js 16 environment; (2) it can be styled for dark mode via Tailwind 4 CSS variables; (3) it must render client-side (charts use browser APIs — they cannot be Server Components). Adding a chart library without a plan for these three constraints produces: a broken chart on the RSC boundary error page, a white chart on a dark background, or a library incompatibility that requires a rewrite.

**Why it happens:**
Developers add Recharts, put it in a Server Component, and hit the "window is not defined" or "use client required" error. They then wrap everything in `"use client"` and wonder why their data fetching now runs on the client.

**How to avoid:**
The chart component must be a Client Component (`"use client"`). The data fetching (snapshot query) happens in a Server Component (the page). The Server Component fetches snapshot data, serializes it to plain numbers (no Prisma.Decimal objects across RSC boundary), and passes it as props to the chart Client Component. Recharts 2.x works with React 19 but verify at install time — check for peer dependency warnings. Style via CSS custom properties that Tailwind 4 / shadcn already defines (`--background`, `--foreground`, `--muted`, etc.) rather than hardcoded hex values. Test in dark mode immediately after wiring.

**Warning signs:**
- Chart component does not have `"use client"` directive
- Chart colors are hardcoded hex values instead of CSS variables
- Recharts import causes `window is not defined` during build
- Chart receives Prisma.Decimal objects as props (will fail at RSC boundary)

**Phase to address:** Performance graph phase

---

### Pitfall 9: Snapshot Job Runs During Market Hours — Captures Intraday Noise

**What goes wrong:**
The croner job is scheduled at an arbitrary time (e.g., every 24 hours from when the job was first registered). If it runs at 2pm on a weekday, it captures the intraday price — which may be mid-swing, before the market closes. The performance graph shows the depot value jumping up and down intraday rather than a clean end-of-day line. Value investors care about end-of-day settled values, not noise.

**Why it happens:**
Developers set `"*/24 * * * *"` or "run every 24 hours from startup" without anchoring to a specific wall-clock time.

**How to avoid:**
Schedule the snapshot job at a fixed time after all relevant markets close. For a global depot (EUR, USD, JPY), the last major market to close is US Eastern time. Schedule the job at 23:00 UTC (7pm ET, after US market close, before Tokyo open for the next day). Use croner's fixed-schedule syntax: `"0 23 * * *"` (23:00 UTC daily). Document this in the job code. Also: if `PriceCache` for a ticker has no entry for today (price fetch failed), carry forward the last known price for the snapshot rather than skipping the holding.

**Warning signs:**
- Croner job is registered with a relative interval ("every 24 hours") instead of a fixed time
- Graph shows intraday price fluctuations rather than daily settled values
- No carry-forward logic when today's price is missing from `PriceCache`

**Phase to address:** Performance graph phase

---

### Pitfall 10: Watchlist Tag Junction Table Used Incorrectly — Tags Not Scoped to User

**What goes wrong:**
The `Tag` table has `@@unique([userId, name])` — tags are user-scoped, which is correct. `WatchlistTag` is a junction between `WatchlistEntry` and `Tag`. If tag creation and assignment are implemented without enforcing that the `Tag.userId` matches the `WatchlistEntry.userId`, one user can inadvertently see or use another user's tags. This is not a severe security issue (tags are not financial data) but produces a confusing UX where users see tags they didn't create.

**Why it happens:**
The junction table pattern is straightforward to write but the userId scope check is easily forgotten when creating a new tag alongside a watchlist entry assignment. The Prisma schema enforces the unique constraint but not the cross-user assignment rule.

**How to avoid:**
Tag creation server actions must always set `userId` from the authenticated session, never from the request body. Before assigning a tag to a watchlist entry, verify `tag.userId === session.user.id`. If a tag is assigned from the request with only a `tagId`, fetch it from DB and verify ownership before inserting into `WatchlistTag`. This check belongs in the server action or Route Handler, not in the component. Add a test case: user A cannot assign user B's tags to their watchlist entries.

**Warning signs:**
- Tag creation accepts `userId` from request body instead of session
- Server action assigns tag to entry without verifying `tag.userId === session.user.id`
- No test for cross-user tag assignment rejection

**Phase to address:** Watchlist phase

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Compute performance graph on-demand from historical prices | No snapshot infrastructure | Rate limit exhaustion, 30-second page loads, broken for non-US stocks | Never — use snapshots |
| Display `?? 0` for null KPI fields | Quick to write | P/E 0, EV/EBITDA 0 are actively misleading to value investors | Never — always `?? 'N/A'` |
| Skip FX conversion in snapshot job | Simpler calculation | Graph line meaningless and noisy for multi-currency depots | Only if all depot holdings are in one currency — document explicitly |
| Load all watchlist fundamentals in parallel on page render | Simple code | API burst throttle; slow page for large watchlists | Never — always cache-read first |
| Put chart component in Server Component | Fewer `"use client"` boundaries | `window is not defined` build error | Never — charts must be Client Components |
| Show DCF result when FCF is null | Avoids empty state design | $0 intrinsic value shown as fact; destroys user trust | Never — require explicit manual FCF input |
| Tags sourced from request body `userId` | Simpler form handling | Cross-user tag contamination | Never — always from session |
| Schedule snapshot job with relative interval | Easy to set up | Captures intraday prices; noisy graph | Never — use fixed UTC time |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| yahoo-finance2 v3 `quoteSummary` for FCF | Accessing `result.financialData.freeCashflow` — note lowercase 'c' | Field is `freeCashflow` not `freeCashFlow` (Yahoo inconsistency); already handled in `yahoo-provider.ts` — do not rename in new code |
| yahoo-finance2 v3 dividend data | Calling `quoteSummary` with `assetProfile` module for dividend info | Use `summaryDetail.dividendRate` and `summaryDetail.exDividendDate` from the already-fetched `summaryDetail` module — no new API calls needed |
| yahoo-finance2 `FailedYahooValidationError` | Letting validation errors propagate; dropping partial data | The existing pattern in `yahoo-provider.ts` already handles this correctly — copy the try/catch pattern, do not simplify it |
| Prisma `BigInt` fields across RSC boundary | Passing `BigInt` values as props to Client Components | BigInt is not serializable via JSON; convert to `number` (safe for display) or `string` before crossing RSC boundary — same issue as `Prisma.Decimal`, already handled in depot page via `.toString()` |
| `DepotSnapshot.marketValue` is `Decimal` | Using `Prisma.Decimal` in chart data arrays | Chart libraries expect `number[]` — call `.toNumber()` on Decimal before building chart dataset |
| Croner in Next.js 16 | Registering croner job inside a React component or in a Server Action | Croner jobs must be registered in a singleton module loaded at app startup — use `instrumentation.ts` (Next.js instrumentation hook) or a dedicated server-side module; never register inside RSC/SA |
| `DcfOverride` nullable fields | Treating null override as "user set it to zero" | Null means "no override — use API data"; never treat null override as a user choice of 0; always check `?? apiValue` not `?? 0` |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| N watchlist fundamentals calls on page load | Watchlist page takes 5-30s; API throttle errors in logs | Single Prisma query for all cached fundamentals; stale refresh deferred to nightly job | At 10+ watchlist entries |
| Snapshot job calls live API for prices | Snapshot job takes minutes; API rate limit hit nightly | Snapshot job reads only from `PriceCache` (already refreshed by price job); no live API calls | From first depot with 10+ holdings |
| Chart renders with Decimal/BigInt props | Build error or runtime crash at RSC boundary | Serialize all numeric data to `number` or `string` before passing to chart Client Component | Every time a chart is rendered |
| Performance graph queries all snapshots without date limit | Slow query for depots with years of snapshots | Add date range filter (`last 12 months` default); add Prisma index on `[depotId, date]` — already exists in schema | At 365+ snapshots per depot |
| DCF recalculation on every keystroke without debounce | Expensive re-render on every character typed in DCF form | Debounce DCF recalculation by 300ms on input change; keep calculation in pure function, not a server action | On every user input |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Tag `userId` accepted from request body | User assigns their tags to another user's watchlist entry (or vice versa) | Always take `userId` from `session.user.id` in server actions — never trust client-supplied userId |
| DCF overrides not scoped to current user | User reads or overwrites another user's DCF assumptions | Prisma query for `DcfOverride` must always include `userId: session.user.id` in `where` clause |
| Watchlist entries not scoped to current user | User reads another user's watchlist | All `WatchlistEntry` queries must include `userId: session.user.id` |
| Public depot snapshot data exposed | Non-owner sees exact portfolio value history via snapshot API | Snapshot data is depot-scoped; apply same `OR [ownerId, isPublic, shares]` guard used in depot page to any snapshot endpoint |
| Dividend records not scoped to depot | Cross-depot dividend leakage | `Dividend` table is ticker-scoped (not depot-scoped); received dividends must be tied to a depot via the transaction type — verify `Dividend.source === 'received'` entries are linked to a specific depotId via Transaction |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Performance graph empty for new depots with no message | User thinks chart is broken; questions app reliability | Show "Performance tracking starts from today. Check back tomorrow for your first data point." placeholder with correct icon |
| DCF intrinsic value shown without input assumptions | User can't verify or understand the output; "black box" | Always display: FCF used, growth rate stage 1/2, discount rate, terminal growth rate, years — collapsible but present |
| Upcoming dividends shown with same visual weight as received | User treats estimates as confirmed income | Color code: received = solid/confirmed palette; upcoming = muted/estimate palette with explicit "Estimated" label |
| Watchlist KPIs blank with no explanation | User thinks KPIs are broken, not missing | Blank KPI cell should have tooltip: "No data available for this ticker from Yahoo Finance" |
| Tag filter on watchlist resets on navigation | User filters by "researching", navigates to depot, returns to watchlist, filter is gone | Persist tag filter in URL query params (`?tag=researching`) so browser back works correctly |
| Dividend calendar shows only future dates with no past context | User cannot see historical received dividend pattern | Show rolling 12-month view: past 6 months + next 6 months; received in past half, upcoming in future half |

---

## "Looks Done But Isn't" Checklist

- [ ] **KPI display:** Renders for AAPL — verify it renders correctly (N/A fields, no 0s) for ALV.DE (German) and 7203.T (Japanese)
- [ ] **DCF calculator:** Shows intrinsic value for AAPL — verify it shows "data unavailable" state (not $0) for a stock with null FCF
- [ ] **DCF calculator:** Saves override — verify "Reset to latest data" restores API values and clears the DcfOverride row
- [ ] **Performance graph:** Renders for a depot with 30+ snapshots — verify it shows placeholder (not error) for a depot with 0 snapshots
- [ ] **Performance graph:** Looks correct in dark mode — verify chart colors are CSS variables, not hardcoded hex
- [ ] **Dividend calendar:** Shows upcoming dividends — verify received and announced entries are visually distinct; verify null payDate does not display as "Jan 1 1970"
- [ ] **Watchlist fundamentals:** Loads for 5 tickers — verify page load time with 25 tickers (all cache hits); simulate a stale cache and verify no API burst
- [ ] **Snapshot job:** Runs and records a snapshot — verify it fires at the correct UTC time (not relative interval); verify it carries forward yesterday's price when today's PriceCache is missing
- [ ] **Multi-currency snapshot:** Snapshot records correct value — verify with a depot holding one EUR stock and one USD stock that the snapshot is not a raw sum of different currencies
- [ ] **Tag scoping:** Creates a tag — verify user B cannot see or use user A's tags; verify tag assignment server action reads userId from session

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Graph implemented as on-demand reconstruction (no snapshots) | HIGH | Build snapshot job; backfill is not possible from free APIs; graph will be empty until snapshots accumulate; communicate reset to users |
| DCF showing $0 for null FCF (deployed to users) | LOW | Fix null guard; add "data unavailable" state; existing DcfOverride rows are unaffected |
| KPIs showing 0 for missing data | LOW | Replace `?? 0` with `?? 'N/A'` throughout; pure display change, no schema change |
| Dividend calendar conflating received/announced | LOW-MEDIUM | Add `source` filter to queries; add visual distinction in UI; no schema change needed |
| Snapshot job fires at wrong time (intraday prices) | LOW | Update croner schedule to fixed UTC time; existing snapshot data is incorrect but only for the first period — purge and restart |
| Watchlist burst-calling API | MEDIUM | Refactor page to single Prisma batch read; add nightly refresh-only pattern; no data loss |
| Tag userId sourced from client | MEDIUM | Add session-scoped userId enforcement in server actions; audit existing tag records for cross-user contamination |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Graph as on-demand reconstruction | Performance graph phase (snapshot job wired first) | Graph page load < 200ms; snapshot row exists after cron fires |
| DCF null FCF treated as zero | DCF calculator phase | DCF shows "data unavailable" state for a ticker with null `freeCashFlow` in cache |
| KPI 0 instead of N/A | KPIs phase | ALV.DE and 7203.T show N/A for sparse fields, not 0 |
| Dividend calendar conflation | Dividend calendar phase | Received and announced entries are visually distinct; source filter present in all queries |
| Multi-currency snapshot | Performance graph phase | Depot with EUR + USD holdings produces correct converted snapshot value |
| Watchlist API burst | Watchlist phase | Page with 20+ entries loads in < 500ms (all cache hits); no live API calls from watchlist page render |
| DCF override staleness | DCF calculator phase | "From API" vs "Your value" shown side by side; "Reset" button clears override fields |
| Chart in Server Component | Performance graph phase | Build succeeds with no `window is not defined` error; dark mode chart verified |
| Snapshot intraday noise | Performance graph phase | Croner job uses `"0 23 * * *"` UTC fixed schedule; documented in code |
| Tag cross-user contamination | Watchlist phase | Server action test: assigning tagId belonging to another user is rejected |

---

## Sources

- Codebase inspection (2026-02-25): `prisma/schema.prisma`, `src/lib/stock/yahoo-provider.ts`, `src/lib/stock/cache.ts`, `src/lib/stock/service.ts`, `src/app/(app)/depots/[id]/page.tsx`, `package.json`. HIGH confidence — direct code analysis.
- Financial domain knowledge: DCF formula behavior with null inputs, value investing KPI semantics (P/E of 0 vs N/A), dividend ex-date vs pay-date distinction. HIGH confidence — stable financial knowledge.
- yahoo-finance2 v3 library: field names and null behavior for non-US fundamentals derived from existing `yahoo-provider.ts` implementation plus training knowledge. MEDIUM confidence — verify `quoteSummary` module fields against yahoo-finance2 v3 docs or source before implementing new data extraction.
- Next.js 16 RSC / Client Component boundary: `"use client"` requirement for browser APIs (charting), `Prisma.Decimal` / `BigInt` non-serializability across RSC boundary. HIGH confidence — confirmed by existing depot page pattern in codebase.
- croner scheduling: fixed cron expression vs. relative interval distinction. HIGH confidence — stable cron behavior.
- Prisma 7.x nullable field handling: `Decimal?` / `BigInt?` fields in schema map to `Prisma.Decimal | null` in TypeScript. HIGH confidence — confirmed by schema inspection.

---
*Pitfalls research for: Depot Manager v1.1 — KPIs, DCF, performance graph, dividend calendar, watchlist*
*Researched: 2026-02-25*
