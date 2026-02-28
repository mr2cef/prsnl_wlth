# Pitfalls Research

**Domain:** Adding dashboard, sparklines, CSV import/export, navigation cleanup, multi-currency dividends, and bulk transaction entry to an existing Next.js 16 / SQLite / yahoo-finance2 stock portfolio app (Depot Manager v2.0)
**Researched:** 2026-02-27
**Confidence:** HIGH — based on direct codebase inspection of all affected files plus external source verification

---

## Critical Pitfalls

### Pitfall 1: Dashboard Aggregation Leaks Private Depot Data

**What goes wrong:**
A cross-depot "total portfolio value" query or server component fetches all accessible depots for the current user (own + shared-with-me + public) and sums their values into "My Portfolio Total." A private depot shared with the user via a write-share appears in their aggregated number without the depot owner's awareness. Conversely, summing public depots owned by strangers into "my total" is semantically wrong even if technically accessible.

**Why it happens:**
The existing per-depot page uses the correct three-way `OR [ownerId, isPublic, shares]` visibility query. The dashboard is a new context where the developer naturally writes `where: { ownerId: session.user.id }` first — then discovers shared depots are missing from "my overview," adds the OR clauses for completeness, and silently crosses the ownership-vs-visibility boundary.

**How to avoid:**
For the portfolio total and allocation, aggregate ONLY depots where `ownerId === session.user.id`. Other accessible depots (shared-with-me, public) are distinct and must never be included in the ownership total. Enforce this at the Prisma query level, not in the display component. Add a test: create a user with one owned depot and one write-share on another user's depot; assert the dashboard total matches only the owned depot's value.

**Warning signs:**
- Dashboard total is larger than the sum of depots the user created.
- The aggregation query uses the same `OR [ownerId, isPublic, shares]` pattern from the depot visibility check.
- No ownership filter (`ownerId: session.user.id`) in the dashboard aggregation query.

**Phase to address:**
Dashboard phase (first feature in v2.0). Establish the aggregation boundary as the first thing before any UI is built on top of it.

---

### Pitfall 2: Sparklines Show Flat Lines When Historical PriceCache Is Empty

**What goes wrong:**
Sparklines require 7–30 days of historical `PriceCache` rows. For tickers added recently, `PriceCache` contains only one entry: today's single close from `warmTickerCache` on transaction POST. The sparkline component receives a one-point array and renders a flat horizontal line — visually identical to "the stock has not moved" — with no indication that data is missing. Users interpret this as a broken feature or misleading data.

**Why it happens:**
`getCachedQuoteSWR` and `warmTickerCache` write one daily close per call. Historical backfill only happens in `computePerformanceTimeline` (triggered by the performance graph API route at `/api/depots/:id/performance`). The sparkline data-fetch pathway is new code that will not automatically invoke that backfill. The `isPriceStale` check in `cache.ts` only tests whether today's entry is >24h old — it does not test whether historical rows exist.

**How to avoid:**
When fetching sparkline data, check `PriceCache` row count for the requested date window first. If fewer than 3 rows exist, trigger a `yf.historical()` backfill in a `next/server` `after()` call using the same pattern already established in `performance.ts`. While data is being backfilled, render a skeleton or "insufficient history" label — never a flat line. The `computePerformanceTimeline` backfill logic is reusable; extract it into a shared `backfillPriceHistory(ticker, from, to)` function rather than duplicating it.

**Warning signs:**
- Sparkline for a ticker added yesterday shows a flat line.
- All watchlist sparklines are flat on first app load.
- No `PriceCache` rows with `date < today` exist for recently added tickers.
- The sparkline data-fetch does not call `yf.historical()` or the backfill helper.

**Phase to address:**
Sparklines phase. Build the backfill helper before building the sparkline renderer, and assert minimum data threshold before rendering.

---

### Pitfall 3: CSV Import Creates Duplicates on Re-Import

**What goes wrong:**
User exports transactions to CSV, edits a few rows, and re-imports the entire file. The import creates duplicate transactions for all unchanged rows because there is no idempotency check. A user with 200 transactions who does this twice now has 600 — and WACB replay is order-sensitive, so duplicate BUY transactions double the cost basis and corrupt all P&L calculations silently.

**Why it happens:**
CSV has no natural primary key. The simplest implementation reads rows and POSTs each one to the existing `/api/depots/:id/transactions` endpoint. Every row succeeds. There is no mechanism to detect "this row already exists."

**How to avoid:**
Implement import as "append with duplicate detection" only:
1. Parse all rows client-side first and display a preview table before any writes.
2. Run a duplicate-detection pass: if a row matches an existing transaction on `(depotId, date, type, ticker, price, quantity)` within floating-point tolerance, flag it as a likely duplicate and skip it unless the user explicitly checks "include anyway."
3. Never implement "replace all transactions" / delete-and-recreate mode.

Export should include the transaction `id` as an opaque read-only column so that future tooling can distinguish new rows from existing ones. Do not allow `id` from CSV to be used as a DB insert value.

**Warning signs:**
- Transaction count doubles after importing the previously exported file.
- Holdings calculations become wrong after import (cost basis doubled).
- The import endpoint does not run a duplicate-detection query before inserting.

**Phase to address:**
CSV import phase. Duplicate detection must be wired before any bulk-insert path is available to users.

---

### Pitfall 4: CSV Date Parsing Silently Mis-Parses European / Broker Formats

**What goes wrong:**
A user exports from a German broker whose CSV uses `DD.MM.YYYY` or `MM/DD/YYYY`. The importer parses `01.06.2024` or `06/01/2024` and silently commits all transactions with the wrong date. WACB replay is chronologically ordered — wrong dates corrupt cost basis for every transaction that follows. The performance graph shifts by months. The user has no indication anything is wrong.

**Why it happens:**
`new Date("01/06/2024")` is locale-dependent in JavaScript. The existing `CreateTransactionSchema` already validates `YYYY-MM-DD` format with `/^\d{4}-\d{2}-\d{2}$/`, but the CSV import layer may parse dates before passing them to the schema, introducing a silent conversion error.

**How to avoid:**
- Document the required import format explicitly in the UI: "Dates must be in YYYY-MM-DD format."
- Validate date columns with the same `/^\d{4}-\d{2}-\d{2}$/` regex used in `CreateTransactionSchema` — reject rows that do not conform.
- Surface per-row errors in the preview table before confirming any imports; never insert partially valid rows.
- In the export, always emit ISO 8601 (`YYYY-MM-DD`) dates regardless of user locale or browser settings.

**Warning signs:**
- Imported transactions appear with dates shifted by exactly 5 months (classic day/month swap).
- CSV import does not use the same Zod schema as the single-row API.
- The preview table does not show a "date format invalid" error for non-ISO dates.

**Phase to address:**
CSV import phase. Validation must run against all rows before any DB writes occur.

---

### Pitfall 5: Multi-Currency Totals Sum Across Different Currencies

**What goes wrong:**
A user holds Apple (USD) and BASF (EUR) in the same depot. The dashboard or dividend calendar sums `price` fields across rows with different `currency` values and displays a single number (e.g., "Total income: €843.12") that is actually USD + EUR added together as if they were the same unit. The number is numerically wrong and misleading.

**Why it happens:**
The `fxRate` field exists on `Transaction` but is hardcoded to `1` in the current POST route (`fxRate: new Prisma.Decimal(1), // hardcoded for Phase 3`). The existing depot page already has this problem: `totalMarketValue` sums `currentPrice * quantity` across all holdings without FX conversion. Any new aggregation that calls `.reduce()` over `price` fields across different `currency` values inherits this mistake.

**How to avoid:**
Two safe approaches — choose one for v2.0:

1. **Display-only separation (recommended for v2.0):** Never add values across currencies. Group all totals by `currency`; show "EUR total" and "USD total" as separate line items. This requires zero FX infrastructure, is always correct, and is the honest approach when `fxRate` is still hardcoded to 1.

2. **FX conversion (defer to v3.0):** Fetch daily rates from a no-registration exchange API (e.g., `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json`) into a small `FxRateCache` table. Multiply amounts before summing.

In v2.0, audit every new aggregation for the `fxRate === 1` assumption. Add a comment `// ASSUMES fxRate=1: multi-currency totals are incorrect until FX conversion is implemented` wherever this applies.

**Warning signs:**
- A dashboard "total" or "income" value is the sum of rows with mixed `currency` column values.
- `fxRate` column is `1` for all rows but the code does not acknowledge this limitation.
- Multi-currency depot has a total that is clearly wrong compared to manual calculation.

**Phase to address:**
Multi-currency / dividend phase. Audit all new aggregation queries for currency mixing before v2.0 ships.

---

### Pitfall 6: Bulk Transaction Insert Is Not Atomic — Partial Failures Corrupt State

**What goes wrong:**
User submits a 10-row bulk transaction form. Rows 1–7 succeed. Row 8 fails server-side (e.g., SELL quantity exceeds current holdings). Rows 9–10 never execute. The UI shows a row 8 error, but rows 1–7 are already committed. The user cannot tell which rows were saved. Clicking "retry" duplicates rows 1–7. WACB is now corrupt because partial BUYs have been recorded.

**Why it happens:**
The natural bulk implementation calls `POST /api/depots/:id/transactions` once per row via `Promise.all()`. Each row is its own HTTP request that commits independently. There is no database transaction spanning all rows.

**How to avoid:**
Option A (preferred): Create a dedicated `POST /api/depots/:id/transactions/bulk` endpoint that wraps all inserts in a Prisma `$transaction()` call. All rows commit atomically — either all succeed or none do. Return a structured error response listing which rows failed and why.

Option B (complement to A): Before sending any rows to the server, use the existing `computeHoldings` pure function client-side to pre-validate that SELL quantities do not exceed current holdings. This catches the most common failure class before the network call.

Never implement bulk insert as a `Promise.all()` over the existing single-row endpoint.

**Warning signs:**
- Bulk submission loops over the single-row endpoint.
- Transaction count after a failed bulk submit is between 0 and the total row count.
- No dedicated bulk endpoint exists in the API.

**Phase to address:**
Bulk transaction entry phase. Design the server endpoint atomically before wiring any UI to it.

---

### Pitfall 7: Navigation Removal Breaks Mobile Reachability Without a Verified Replacement

**What goes wrong:**
The bottom nav (`MobileBottomNav` in `mobile-nav.tsx`) is removed by deleting the `<MobileBottomNav />` import in `app-shell.tsx`. Mobile users (375px) who relied on the always-visible bottom tab bar now have only the hamburger sheet for navigation — two taps instead of one, and the sheet must be discovered. During the transition period, mobile UX regresses noticeably. Desktop users are unaffected (sidebar unchanged), so testing on desktop gives a false all-clear.

**Why it happens:**
The bottom nav and the hamburger sheet nav are independent components. Removing one line (`<MobileBottomNav />`) feels trivially small. The behavioral impact is only visible on a real mobile viewport. The `navItems` array is currently duplicated between `app-shell.tsx` and `mobile-nav.tsx` — this drift risk means both must be updated together if the nav destination set changes during cleanup.

**How to avoid:**
- Consolidate the `navItems` constant into a single shared file (e.g., `src/lib/nav-items.ts`) before making any structural changes. This eliminates drift risk.
- Do not remove the bottom nav until the replacement mobile nav (e.g., a more prominent top bar, or collapsible bottom bar) has been tested on a real 375px mobile viewport.
- If reducing nav items, verify the most-accessed destinations (Dashboard, Depots) remain reachable in ≤ 2 taps from any page on mobile.
- The `pb-16 md:pb-0` padding on `<main>` in `app-shell.tsx` exists specifically to avoid content hiding behind the bottom nav. Remove this padding in the same commit that removes the nav — do not leave orphaned spacing.

**Warning signs:**
- Bottom nav removed but `pb-16` padding still present on `<main>` (blank space at bottom).
- Navigation tested only on desktop after structural change.
- `navItems` defined in two places with different items after a nav edit.

**Phase to address:**
Navigation cleanup phase. Test on 375px mobile viewport before merging any nav change.

---

### Pitfall 8: Valuation Bug Fix Introduces a Race Condition on New Ticker

**What goes wrong:**
The reported bug: valuations are blank until page refresh for newly added stocks. The likely fix triggers `warmTickerCache` on transaction POST and then causes the depot page to re-render. If the fix moves the warm call to `after()` unconditionally (to reduce POST latency), the RSC page re-renders before `warmTickerCache` has completed. `getCachedQuoteSWR` returns `null` for the never-cached ticker. The valuation column is blank on the first render; data only appears on the second render — the bug is not fixed, only made slightly faster.

**Why it happens:**
The existing `transactions/route.ts` already has the correct two-path logic:
- Cache miss (`existingCache === null`): `await warmTickerCache(ticker)` synchronously before the 201 response.
- Cache stale (exists but old): `after(() => warmTickerCache(ticker))` in the background.

A developer "simplifying" this to always use `after()` for consistency breaks the new-ticker path. The comment in the route file explains the intent but it may be overlooked during refactoring.

**How to avoid:**
Do not change the two-path warm logic when fixing the valuation bug. The bug is almost certainly in the UI layer (the `router.refresh()` call or the SWR polling interval), not in the cache warm path. Fix at the UI layer first. Add a comment explaining that the synchronous warm on cache-miss is intentional and must not be moved to `after()`.

**Warning signs:**
- `warmTickerCache` is called exclusively via `after()` in the transactions POST route.
- A brand-new ticker (no `PriceCache` row) still shows N/A price after the dialog closes.
- The fix adds a `setTimeout` or polling loop in the UI rather than addressing root cause.

**Phase to address:**
Valuation bug fix phase — this should be the earliest phase in v2.0 since sparklines depend on `PriceCache` being populated correctly.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Hardcoded `fxRate: 1` on all transactions | No FX infrastructure needed | Mixed-currency totals are numerically wrong; misleads users | Only acceptable until FX phase; must be clearly documented with `// ASSUMES fxRate=1` comments |
| Duplicate `navItems` in `app-shell.tsx` and `mobile-nav.tsx` | Copy-paste speed | Nav items drift — a new destination added to one nav is missing from the other | Never; consolidate before any nav changes |
| Bulk insert via `Promise.all()` over single-row endpoint | Reuses existing API; fast to implement | Partial-failure ambiguity; no atomicity; WACB corruption risk | Only for quick-add repeat mode (one row at a time); never for multi-row spreadsheet mode |
| No `id` column in CSV export | Simpler CSV schema | Cannot detect re-imports; no link from exported CSV rows back to DB | Only acceptable if import is append-only with duplicate detection |
| `price` field dual-purposed as cash amount in `CASH_IN`/`CASH_OUT`/`DIVIDEND` | No schema change needed | Column labelled "price" in CSV export actually means "amount" for cash rows | Acceptable in DB; use clear column aliases ("amount") in CSV headers |
| Per-request `computePerformanceTimeline` with Yahoo `historical()` | No snapshot table needed | Slow first load for long-held depots; Yahoo rate limits hit under concurrent use | Acceptable for small closed user group; nightly snapshot job is the v2.0+ solution |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Yahoo Finance `yf.historical()` for sparkline backfill | Calling in the RSC render path for every ticker (blocks page load) | Call inside `after()` on first cache miss; serve skeleton while data is being backfilled |
| Yahoo Finance `yf.historical()` date range | Requesting the full depot history range for a 7-day sparkline | Pass `period1` and `period2` that match only the sparkline window; never over-fetch |
| Exchange rate free APIs | Calling on every page load or for every transaction | Cache in DB keyed by `(baseCurrency, quoteCurrency, date)`; refresh at most once daily; never on render |
| PapaParse / browser CSV parsing | Trusting client-parsed output without server re-validation | Always re-validate each parsed row server-side using the existing `CreateTransactionSchema` from `transactions/route.ts` |
| Recharts with time-series gaps | Rendering missing data points as flat carry-forwards | Use `connectNulls={false}` and pre-process data to explicitly mark gaps; do not carry-forward silently |
| `useFieldArray` in react-hook-form | Using array row index as React `key` | Use `field.id` (not index) as the key; do not share one `useFieldArray` name across multiple instances |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Dashboard fetches M depots × N tickers × getCachedQuoteSWR in a loop | Dashboard page takes 3–10s | Batch all tickers into a single `PriceCache.findMany` across all depots; never call quote service in a per-ticker loop | 3+ depots with 10+ holdings each |
| Sparkline backfill runs for all tickers simultaneously | Server hangs; Yahoo rate-limit hit; all sparklines broken | Serialize or limit concurrency of `yf.historical()` calls (e.g., `p-limit` at 3); never `Promise.all()` over uncached tickers | 10+ never-cached tickers loaded at once |
| `computePerformanceTimeline` called for each depot on the dashboard page | O(N depots) × heavyweight computation per dashboard load | Do not compute performance timelines on the dashboard; show only current value from `PriceCache` + transaction replay | 3+ depots with >1 year of history |
| `useFieldArray` with 50+ rows triggers full re-render on keypress | Bulk entry spreadsheet becomes laggy | Wrap row components in `React.memo`; avoid `useWatch` at the form root level | 20+ rows in the bulk entry table |
| Large CSV file (100k+ rows) parsed synchronously on the main thread | UI freezes during file selection or upload | Use PapaParse streaming or a Web Worker; show a progress indicator; clamp max rows with a clear error | Files >1 MB (common for multi-year broker exports) |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Dashboard aggregation using the visibility OR clause instead of `ownerId` filter | Financial totals of other users' depots appear in the current user's "My Portfolio" | Enforce `ownerId: session.user.id` for all ownership aggregation; never use the accessibility OR pattern for totals |
| CSV import endpoint accepts `ticker` without normalization | Tickers like `"aapl"` and `"AAPL"` create duplicate `Stock` rows, breaking FK joins | Apply `.toUpperCase().trim()` transform — same as in existing `CreateTransactionSchema` |
| Bulk insert endpoint skips the `canWrite` guard | A shared-read user can bulk-insert transactions into a depot they do not own | The bulk endpoint must reuse the same `canWrite(depotId, userId)` function used in the single-row route |
| `fxRate` accepted from CSV import | User injects `fxRate: 999` to manipulate cost basis in their own historical data | Always ignore `fxRate` from CSV; hardcode to `1` server-side (current behavior) regardless of what the file contains |
| `notes` column exported without warning | Notes may contain sensitive personal memos about trades | Export notes by default (required for round-trip import parity) but document the export includes personal notes; never strip silently |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Bulk entry clears the entire form on any single-row error | User loses all entered data; re-enters everything | Highlight only the failing row(s) in red; preserve all valid rows in form state; show a row-level error message |
| Sparkline shows a flat line for recently added stocks | User thinks the stock is unmoving or the feature is broken | Show a loading skeleton or "Insufficient history (N days)" label when fewer than 3 `PriceCache` rows exist |
| CSV import shows "imported 47 rows" without a preview | Silent bad data (wrong dates, wrong amounts) committed to DB before user can review | Always show a preview table of all parsed rows with per-row validation warnings; require explicit "Confirm import" action |
| Navigation change removes bottom nav without informing users | Mobile users lose fastest navigation path; confusion persists until they discover the hamburger | Add a one-time dismissable toast ("Navigation moved to the menu button") on first visit after the change |
| Quick-add repeat mode pre-fills ticker but not date | User entering 10 same-day transactions must change the date manually 10 times | Pre-fill both ticker AND date from the previous successful submission |
| Transaction edit allows changing `type` on existing records | Changing `BUY` to `SELL` retroactively corrupts WACB for all subsequent transactions | Lock the `type` field once a transaction is committed; require delete-and-re-enter to change type |
| Dashboard total is `null` when any holding has no price data | Entire portfolio total disappears; user sees nothing | Show total with a footnote "Excludes N positions with no current price data" rather than hiding the number entirely |
| DCF sensitivity table shows blank cells when EPS/FCF is null | User cannot distinguish "this cell is calculating" from "no data" | Show "N/A" in cells where the required input is missing; never show blank or `0` |

---

## "Looks Done But Isn't" Checklist

- [ ] **Dashboard privacy:** A user with a write-share on another user's depot does NOT see that depot's value in their own portfolio total.
- [ ] **Dashboard total with missing prices:** A holding with no `PriceCache` entry shows "Excludes N positions" note — the total does not disappear.
- [ ] **Sparkline for new ticker:** Add a new ticker; sparkline shows a skeleton or "insufficient history" label (not a flat line) immediately after adding.
- [ ] **Sparkline backfill:** After backfill completes, sparkline renders real historical data on next page load (no extra manual refresh needed).
- [ ] **CSV round-trip:** Export all transactions, re-import the same CSV, assert transaction count is unchanged (zero duplicates created).
- [ ] **CSV date rejection:** Import a CSV with `DD/MM/YYYY` dates; confirm the preview shows a per-row error and no rows are inserted.
- [ ] **Bulk atomicity:** Submit 5-row bulk entry where row 3 has an invalid SELL quantity; confirm rows 1–2 were NOT committed to the DB.
- [ ] **Multi-currency totals:** A depot with USD and EUR holdings shows separate currency totals (or no total) — not a single mixed-currency sum.
- [ ] **Navigation on 375px mobile:** After bottom nav removal, all 5 nav destinations are reachable in ≤ 2 taps from any page.
- [ ] **Orphaned spacing:** After bottom nav removal, `pb-16` bottom padding is removed from `<main>` in `app-shell.tsx`.
- [ ] **Valuation bug:** Add a brand-new ticker via BUY transaction; price is visible immediately after the dialog closes (no page refresh needed).
- [ ] **DCF sensitivity table:** All 25 cells render for a ticker with null EPS/FCF — cells show "N/A", not blank or 0.
- [ ] **Watchlist "In Depot" indicator:** After buying a watchlist ticker, the indicator appears on the watchlist page (on next load or refresh).
- [ ] **fxRate in bulk/CSV insert:** A CSV row with `fxRate: 999` results in `fxRate: 1` in the DB — client-supplied fxRate is ignored.

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Duplicate transactions from CSV re-import | HIGH | Write a one-time script that groups transactions by `(depotId, date, type, ticker, price, quantity)` and soft-deletes duplicates; verify WACB output matches pre-import state; notify affected users |
| Wrong dates from locale-mismatched CSV import | HIGH | Identify all transactions inserted in the import batch (by `createdAt` timestamp cluster); present them to the user for review; delete and re-import with a corrected file |
| Dashboard leaking cross-depot values | MEDIUM | Fix the aggregation query `where` clause; no data corruption — display-only bug; deploy fix immediately |
| Sparklines showing flat lines | LOW | Trigger `yf.historical()` backfill for affected tickers; `PriceCache` populates automatically; sparklines fix on next page load |
| Partial bulk insert (rows 1–N committed, N+1 failed) | MEDIUM | Identify committed rows by `createdAt` timestamp (all within the same second); present to user for review; delete or correct individually |
| Bottom nav removed but users are confused | LOW | Re-add `<MobileBottomNav />` temporarily while the replacement pattern is validated |
| Mixed-currency total displayed | LOW | Fix the aggregation to group by currency; no data loss — display-only bug |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Dashboard privacy leak | Dashboard phase | Test: user with write-share on foreign depot — their portfolio total excludes that depot's value |
| Dashboard total hidden when prices missing | Dashboard phase | Test: depot with uncached holding shows total with "N positions excluded" note |
| Sparkline flat line for new tickers | Sparklines phase | Manual: add new ticker; verify skeleton shown, not flat line |
| Sparkline backfill triggers on cache miss | Sparklines phase | Integration test: `PriceCache` for ticker gains historical rows after `after()` callback fires |
| CSV import duplication | CSV import phase | Integration test: import same CSV twice; transaction count unchanged |
| CSV date locale mismatch | CSV import phase | Unit test: `DD/MM/YYYY` rejected; `YYYY-MM-DD` accepted |
| Bulk insert partial failure | Bulk entry phase | Integration test: row 3 fails; rows 1–2 not in DB (atomic rollback) |
| Mixed-currency totals | Multi-currency / dividend phase | Unit test: depot with USD + EUR holdings returns two separate currency totals (not a sum) |
| Navigation regression on mobile | Navigation cleanup phase | Manual: 375px viewport; all 5 destinations ≤ 2 taps from any page after bottom nav removed |
| Orphaned bottom padding after nav removal | Navigation cleanup phase | Visual: no blank space at bottom of mobile content after bottom nav removed |
| Valuation race condition on new ticker | Valuation bug fix phase (first phase) | Manual: add new ticker; price visible immediately without reload |
| fxRate injection via CSV | CSV import phase | Unit test: CSV row with `fxRate` field results in `fxRate: 1` in DB |
| useFieldArray re-render lag | Bulk entry phase | Manual: enter 20+ rows in spreadsheet mode; no perceptible keypress lag |

---

## Sources

- Codebase inspection: `/src/app/api/depots/[id]/transactions/route.ts` — fxRate hardcoded at 1, two-path cache warm logic, `canWrite` guard pattern
- Codebase inspection: `/src/lib/performance.ts` — `yf.historical()` backfill pattern already established; reusable for sparklines
- Codebase inspection: `/src/components/app-shell.tsx` + `/src/components/mobile-nav.tsx` — duplicate `navItems`, both nav systems coexist, `pb-16` padding dependency
- Codebase inspection: `/src/lib/holdings.ts` — WACB replay is order-sensitive; pure function reusable for client-side bulk validation
- Codebase inspection: `/src/lib/stock/service.ts` — `getCachedQuoteSWR` returns null for never-cached tickers; two-path warm contract
- Codebase inspection: `/prisma/schema.prisma` — `fxRate` field exists; `Transaction.currency` field exists; `DepotShare` visibility model
- Recharts time-series gap issues: https://github.com/recharts/recharts/issues/2126
- React Hook Form `useFieldArray` pitfalls: https://hackmd.io/@linfini/HJnyrm0Dge
- React Hook Form `useFieldArray` docs: https://react-hook-form.com/docs/usefieldarray
- Free no-registration exchange rate API: https://github.com/fawazahmed0/exchange-api
- CSV date locale validation risks: https://blog.csvbox.io/csv-date-validation/

---
*Pitfalls research for: Depot Manager v2.0 — dashboard, sparklines, CSV import/export, navigation cleanup, multi-currency dividends, bulk transaction entry*
*Researched: 2026-02-27*
