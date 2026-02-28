# Feature Landscape

**Domain:** Value Investor Portfolio Tracker — v2.0 User Experience
**Researched:** 2026-02-27
**Confidence:** HIGH (existing codebase is ground truth; domain patterns are stable)

> **Scope note:** This file covers v2.0 features only. All v1.0 and v1.1 features are already shipped.
> The codebase (`src/components/`, `prisma/schema.prisma`, `src/app/`) is used as ground truth
> for what exists. Research focuses on expected UX behavior, correct feature boundaries, and
> implementation complexity for the NEW features only.

---

## What Is Already Built (Do Not Rebuild)

From codebase inspection as of 2026-02-27:

- Dashboard page exists at `/dashboard` — shows depot cards, no aggregate KPIs yet
- Mobile bottom nav (`MobileBottomNav`) + hamburger slide-in sheet both exist simultaneously
- `AddTransactionDialog` — single-row modal form, one transaction at a time, no repeat mode
- `TransactionHistory` — read-only table, no edit/delete affordance
- DCF calculator fully built at `/dcf/[ticker]` with auto-populate + save, dual-column results
- Holdings table with all 5 KPIs (P/E, P/B, D/E, EV/EBITDA, Div Yield) per row
- Watchlist with multi-tag filtering, inline KPIs, `notes` field
- `Dividend` table has `currency` field — multi-currency is schema-ready but untested in UI
- `PriceCache` stores historical daily prices (OHLCV) per ticker — sparkline data exists
- No sparklines rendered anywhere in the UI currently
- No CSV import/export anywhere in the app

---

## Table Stakes

Features users expect in a portfolio tracker at this stage. Missing any of these makes v2.0 feel
like an incomplete daily-driver.

| Feature | Why Expected | Complexity | Depends On |
|---------|--------------|------------|------------|
| Portfolio dashboard with aggregate totals | Any tracker past MVP shows total value and P&L across all depots on one screen. Without it, users must open each depot individually to understand their overall position. | MEDIUM | Requires iterating all depots + summing holdings with current prices |
| Allocation chart (per depot or per ticker) | Donut or bar chart showing concentration by position. Standard in every tracker from Yahoo Finance to Robinhood. | LOW | Holdings data already computed |
| Edit / delete a transaction | Users make data entry mistakes. A tracker with no edit button forces users to delete and re-enter. Expected since v1.0 — now overdue. | LOW | Existing transaction API; need PATCH/DELETE endpoints + inline edit UI |
| Navigation reduced to one mechanism (no double nav) | Both bottom tab bar and hamburger drawer exist simultaneously on mobile — this is redundant and wastes 64px of vertical space. Users expect one consistent navigation pattern. | LOW | Remove `MobileBottomNav`, keep hamburger only |
| DCF sensitivity table | Deferred from v1.1 as P2. Now it is expected since DCF calculator is live. Standard finance tool — shows intrinsic value range across growth/discount rate matrix. | LOW | DCF calculator already built; computation is a nested loop |
| Watchlist "In Depot" indicator | Users maintain a watchlist of stocks they are researching. They expect to see at a glance which ones they already own. Without this, watchlist and holdings feel disconnected. | LOW | Holdings derived from transactions; join watchlist entries with holdings |
| Transaction editing (inline or via dialog) | Correction flow: user sees wrong price → clicks row → edits inline or in dialog → saves. | LOW | Needs PATCH /api/depots/[id]/transactions/[txId] |
| Quick-add / repeat mode on transaction form | After recording several dividends or a series of buys, re-opening a dialog with the last values pre-filled saves time. Pattern common in expense trackers. | LOW | State management only; no API changes |

---

## Differentiators

Features that go beyond generic trackers and strengthen the value-investing identity of this app.

| Feature | Value Proposition | Complexity | Depends On |
|---------|-------------------|------------|------------|
| Sparklines in holdings and watchlist rows | A 7-day or 30-day price sparkline next to each ticker gives immediate trend context without leaving the table. Most free trackers show only a % change number. Sparklines communicate directionality, volatility, and recency at a glance. | MEDIUM | `PriceCache` already stores daily prices per ticker — data exists, just not rendered |
| Sparklines on dashboard depot cards | Small area chart on each depot card showing the last 30 days of market value. Turns a static card into a live signal. Rare in free tools. | MEDIUM | `DepotSnapshot` already stores daily depot value — data exists |
| Multi-row / spreadsheet-style transaction entry | Users importing months of historical data cannot use a one-at-a-time dialog. A multi-row form (add row, fill, add another) matches how users think when batch-entering data. | MEDIUM | No API change needed; UI adds dynamic row management |
| CSV import with field mapping | Users with existing data in a broker export, a spreadsheet, or another tracker want to import without manual entry. CSV import with a field-mapping step (not a rigid fixed format) is far more useful than a fixed schema. | HIGH | New API endpoint; parsing, validation, preview UI |
| CSV export | Export all transactions for a depot as CSV. Used for backup, tax reporting, migration. Simpler than import but users value data portability. | LOW | Read-only — serialise transactions to CSV in an API response |
| Multi-currency dividend support | Users with international holdings receive dividends in different currencies (EUR, USD, GBP, CHF). The schema already has `Dividend.currency` and `Transaction.currency`. The dividend UI should display the native currency per payment rather than forcing a single currency. | LOW | Schema ready. UI needs to show currency per dividend row; no FX conversion needed |
| DCF sensitivity table on the calculator page | A 5×5 or 3×5 matrix: rows = discount rate ±2 steps, columns = terminal growth rate ±2 steps, cells = intrinsic value per share. Computed client-side in microseconds. Turns the single DCF number into an honest range. Standard in professional finance software, absent from all free retail tools. | LOW | `computeDcf` already exists; sensitivity table is a nested loop over the existing engine |

---

## Anti-Features

Features commonly requested in the portfolio tracker space that this app should explicitly not build.

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| FX conversion of dividends to depot currency | Converting foreign dividends to depot base currency requires reliable live FX rates, introduces rounding, and creates audit confusion for tax purposes. Complicates the dividend calendar with rate ambiguity. | Display dividend in its native currency. User's broker handles FX conversion; they know the rate. |
| Full column mapping wizard for CSV import (like Portfolio Performance) | A drag-and-drop column mapper with save-template support is a feature unto itself. Overkill for a small private tool with 2–5 active users who can follow a documented format. | Document a fixed CSV column format. Provide a sample file. Accept that format only. |
| Inline inline P&L on transaction history rows | Showing unrealized gain per transaction row requires cost basis allocation across multiple buys — complex accounting (FIFO vs WACB) that conflicts with the existing WACB engine. | Show P&L at the holding level, not the transaction level. Current design is correct. |
| Broker OAuth / API integration for automatic imports | Requires broker-specific OAuth flows and API keys. Out of scope, security surface, and maintenance burden. | CSV import covers the bulk-load use case. |
| Real-time price refresh in dashboard | Self-refreshing price tiles with WebSocket or polling for a daily-cadence value investor. Adds complexity, burns Yahoo Finance quota, adds UI jitter. | TTL-cached prices (24h) are correct for value investors. Add a manual refresh button if staleness is a concern. |
| Treemap / bubble chart portfolio visualization | Visually impressive but hard to read in dark mode, adds charting complexity, and provides less actionable information than a sorted bar chart for position sizes. | Allocation donut or horizontal bar chart. Clean, simple, readable. |
| Historical P&L by position over time | Requires storing daily holdings snapshots per ticker, not just depot-level snapshots. Significant data volume for a SQLite self-hosted app. | Depot-level performance graph already covers "is my money growing?" |

---

## Feature Detail: Portfolio Dashboard

### Expected Behavior

The dashboard is the "morning check" screen. A user opening the app expects to see their current
financial position in under 3 seconds without navigating anywhere.

**Required cards / sections:**

1. **Total Portfolio Value** — sum of market value across all depots the user owns or has access to.
   Display in depot currency (if mixed, show each currency separately — do not convert).
2. **Total P&L** — total market value minus total invested capital. Show both absolute (€ amount)
   and percentage. Color-code: green if positive, red if negative.
3. **Allocation chart** — donut or sorted horizontal bar chart showing % of portfolio value per
   depot (not per stock — stock-level allocation is too detailed for this view).
4. **Depot cards with aggregate KPIs** — each depot card shows total value, P&L %, and a small
   sparkline of the last 30 days.
5. **Quick links** — "Add Transaction" shortcut and links to each depot.

**What to avoid on the dashboard:**
- Do not show individual stock rows — that belongs on the depot page.
- Do not try to compute cross-depot allocation by ticker — too complex and too slow.
- Do not show KPIs (P/E, P/B) at the dashboard level — those are per-holding metrics, not
  portfolio-level metrics.

### Aggregate Value Calculation

```
For each depot the user can see:
  for each holding in depot:
    holding_market_value = quantity × currentPrice (from PriceCache)
  depot_market_value = sum(holding_market_value) + cash_balance
  depot_invested_capital = sum(buy transactions) - sum(sell proceeds) + net cash flows

Total portfolio market value = sum(depot_market_value)
Total portfolio invested capital = sum(depot_invested_capital)
Total P&L = total_market_value - total_invested_capital
```

Multi-currency note: If depots have different currencies, display each currency group separately.
Do not perform FX conversion on the dashboard — there is no reliable FX source in the stack.

### Complexity Notes

- The per-depot holdings + P&L computation already exists in the depot page server component.
  The dashboard needs to call the same logic across all accessible depots.
- Caching concern: loading 5 depots × 20 holdings each = 100 price cache reads. All are SWR-style
  non-blocking reads, so page load is fast. But the KPI computation may need a shared utility.
- A loading skeleton for each depot card is essential — do not block the dashboard on slow
  cache misses.

**Confidence:** HIGH for feature scope. MEDIUM for multi-currency aggregation (no FX, show
separately is the right call but requires clear UI for mixed-currency portfolios).

---

## Feature Detail: Sparklines

### Expected Behavior

A sparkline is a miniature line chart (60–120px wide, 24–32px tall) showing price trend over a
short lookback period. No axes, no labels, no tooltip required in the row context (tooltip is
nice-to-have). The goal is instant directionality at a glance.

**Where sparklines appear:**

| Location | Data | Lookback | Chart Type |
|----------|------|----------|------------|
| Holdings table row (per ticker) | Daily close from `PriceCache` | 30 days | Area or line, color-coded by trend |
| Watchlist table row (per ticker) | Daily close from `PriceCache` | 30 days | Area or line, color-coded by trend |
| Dashboard depot card | Daily `marketValue` from `DepotSnapshot` | 30 days | Area line, depot-level trend |

**Color convention:**
- If last price > first price in the window: green area fill
- If last price < first price in the window: red area fill
- If no data (< 3 data points): show dashes "—" not an empty chart

**Implementation approach (Recharts):**
The project already uses Recharts for the performance chart. Recharts can render a sparkline by
creating a `<LineChart>` or `<AreaChart>` with all axes hidden, no margins, fixed width/height,
and `isAnimationActive={false}`. No additional library needed.

```tsx
// Minimal Recharts sparkline
<AreaChart width={80} height={28} data={points}>
  <Area dataKey="close" dot={false} isAnimationActive={false} stroke={color} fill={fill} />
</AreaChart>
```

**Data availability:**
`PriceCache` stores `(ticker, date, close, currency)`. The last 30 entries per ticker are
sufficient for a sparkline. Data exists for any ticker that has been viewed since v1.0.
New tickers added for the first time will have only today's price — show dashes until
enough history accumulates.

**Performance concern:**
Fetching 30 price rows per holding × 20 holdings = 600 DB reads per page load. This must be
batched (one query per table with `WHERE ticker IN (...)` and `ORDER BY date DESC LIMIT 30`),
not N individual queries.

**Confidence:** HIGH — data exists, Recharts already in stack, implementation is standard.

---

## Feature Detail: Navigation Cleanup

### Current State (Problem)

On mobile, the app currently has **two** navigation mechanisms simultaneously:

1. **Bottom tab bar** (`MobileBottomNav`) — fixed 64px bar with 5 icons + labels
2. **Hamburger + slide-in sheet** (`AppShell`) — hamburger icon in the top bar opens a full
   left-side menu

The bottom tab bar duplicates the hamburger menu entirely. It wastes 64px of vertical space on
mobile (significant on a 667px-height phone), creates UI inconsistency (two nav surfaces), and
makes the active-state highlight appear in two places at once.

### Expected Behavior After Cleanup

1. Remove `MobileBottomNav` entirely (delete the component + its reference in `AppShell`).
2. Remove the `pb-16 md:pb-0` padding on the main content area that compensates for the bottom nav.
3. Keep the hamburger icon in the top bar and the slide-in Sheet — this is the canonical mobile
   navigation pattern for apps with 5+ nav items.
4. Ensure hamburger closes after navigation (already implemented in `AppShell`).

**Reduce navigation clicks — what this means:**
The current flow to get from the dashboard to a specific depot's DCF calculator is:
Dashboard → Depots list → Depot page → (click ticker) → DCF page = 3 clicks.

The "reduce clicks" requirement from PROJECT.md likely means:
- Each holding row in the holdings table should have a direct link to `/dcf/[ticker]`
- Each watchlist row should link to `/dcf/[ticker]`
- Dashboard depot cards should link directly to the depot page (already present via `DepotCard`)
- Consider "recently viewed" or a quick-jump search — but this is optional scope expansion

**Confidence:** HIGH — the problem is clearly visible in the code. The fix is removal, not
addition.

---

## Feature Detail: Bulk Transaction Entry

### Expected Behavior

Two sub-features, both address the same problem (slow one-at-a-time form):

**Sub-feature 1: Multi-row form**

A spreadsheet-like table where each row is a transaction in progress:
- One header row with column names
- Each data row: Type | Ticker | Date | Quantity | Price | Fees | Currency
- "Add row" button appends a new empty row
- Each row validates independently
- "Save all" submits all valid rows in a single request (or sequential requests)
- Delete icon per row to remove it before saving
- Mobile: horizontal scroll on the table is acceptable; this is a data-entry feature not a
  display feature and is used primarily on desktop

**Why this pattern (not a wizard or multiple dialogs):**
Value investors recording a month of historical buy transactions want to see all rows at once to
check for errors before submitting. The spreadsheet metaphor is exactly what they expect.

**Sub-feature 2: Quick-add repeat mode**

A toggle on the existing `AddTransactionDialog`:
- When "Repeat mode" is on: after a successful submission, the dialog stays open and pre-fills
  the same Type, Date, and Currency (the fields that stay the same between repeat entries)
- Ticker, Quantity, Price, Fees reset to empty
- "Done" button closes the dialog

**Why this is distinct from multi-row:**
Repeat mode is for real-time entry (recording today's buys one at a time but quickly).
Multi-row is for historical batch entry. Both are useful; both are simple to implement.

**API note:**
Neither feature requires a new bulk API endpoint. The existing `POST /api/depots/[id]/transactions`
can be called sequentially from the client. A batch endpoint would be a nice optimization but is
not required for v2.0.

**Confidence:** HIGH for scope definition. MEDIUM for multi-row UX on mobile (horizontal scroll
table is acceptable but not ideal — may need column hiding on narrow viewports).

---

## Feature Detail: CSV Import / Export

### CSV Export (Simpler)

**Expected behavior:**
- Button on the depot transactions page: "Export CSV"
- Downloads a `.csv` file named `[depot-name]-transactions-[date].csv`
- One row per transaction, one header row
- Columns: `date,type,ticker,quantity,price,fees,currency,notes`
- Date format: `YYYY-MM-DD` (ISO 8601 — unambiguous, parseable everywhere)
- Numeric fields: plain decimal numbers, no thousands separator, no currency symbol
- Implementation: server-side API route returns `Content-Type: text/csv` with
  `Content-Disposition: attachment; filename=...`

**No schema changes needed** — all fields already in `Transaction`.

### CSV Import (More Complex)

**Expected behavior:**
1. User clicks "Import CSV" on the depot transactions page
2. File picker opens — accepts `.csv` files only
3. File is parsed client-side (or sent to API for parsing)
4. Preview step: show first 10 rows as a table with validation status per row
5. Rows with errors highlighted — user sees what will fail before committing
6. "Confirm import" submits all valid rows
7. Invalid rows are skipped with a summary: "3 of 25 rows skipped — see errors below"

**Fixed column format (not a mapper wizard):**
```
date,type,ticker,quantity,price,fees,currency,notes
2024-01-15,BUY,AAPL,10,185.50,5.00,USD,
2024-01-15,CASH_IN,,,,1000.00,EUR,Initial deposit
2024-01-20,DIVIDEND,BASF.DE,,,,EUR,Q4 dividend
```

Rules:
- `date`: required, YYYY-MM-DD
- `type`: required, one of BUY/SELL/CASH_IN/CASH_OUT/DIVIDEND
- `ticker`: required for BUY/SELL/DIVIDEND, empty for CASH_IN/CASH_OUT
- `quantity`: required for BUY/SELL, empty otherwise
- `price`: required for BUY/SELL, used as `amount` for CASH_IN/CASH_OUT/DIVIDEND
- `fees`: optional, defaults to 0
- `currency`: required, 3-letter ISO 4217 code
- `notes`: optional

**Error handling:**
- Row-level: highlight invalid rows with specific error message per field
- File-level: reject files larger than 1MB (spam/abuse guard for self-hosted)
- Duplicate detection: warn if a transaction with the same date/type/ticker/quantity already
  exists (not a hard block — user may have legitimate identical transactions)

**Confidence:** HIGH for export (trivial). MEDIUM for import (validation logic + preview UI is
30-40% of the complexity, not the actual persistence).

---

## Feature Detail: Transaction Editing

### Current State

`TransactionHistory` is a read-only table. There is no edit or delete affordance.

### Expected Behavior

**Inline edit (preferred for simple corrections):**
- Each transaction row has an action menu (three-dot or pencil icon)
- Clicking opens an edit version of the same form fields used in `AddTransactionDialog`,
  pre-filled with the current values
- The form validates with the same rules
- On save: `PATCH /api/depots/[id]/transactions/[txId]` — update the record
- On cancel: no change

**Delete:**
- Delete button in the same action menu
- Requires confirmation (browser `confirm()` or shadcn `AlertDialog`)
- On confirm: `DELETE /api/depots/[id]/transactions/[txId]`
- Re-derive holdings from transactions after delete (same mechanism as add)

**Access control:**
- Only depot owner or write-access shared user can edit/delete
- Read-access shared users see the row but no edit affordance

**Notes on `router.refresh()` pattern:**
The existing codebase uses `router.refresh()` after mutations to re-fetch server component data.
This pattern should be preserved for edit/delete — no separate state management needed.

**Confidence:** HIGH — the AddTransactionDialog already has the form logic. Edit is a copy of that
form pre-filled with existing values. The main work is the PATCH/DELETE API endpoints.

---

## Feature Detail: Valuation Loading Bug Fix

### Current Problem

When a user adds a new stock (BUY transaction with a ticker not previously seen), the valuation
(DCF intrinsic value, fundamentals) shows blank until page refresh. This is a cache population
timing issue — the `FundamentalsCache` is populated asynchronously after the first API call,
but the page renders before the cache write completes.

### Root Cause (Hypothesis)

The SWR-style cache pattern (`getCachedQuoteSWR`) triggers a background refresh if the cache
is stale. The background fetch completes after the page has already rendered. On hard refresh,
the cache is now populated so the data appears.

### Expected Fix

This is not a feature — it is a bug fix. The fix approach depends on whether:

1. The fundamentals fetch is truly async and the page component does not wait for it — fix by
   ensuring the page awaits fundamentals data for new tickers before rendering
2. The route cache is serving a stale Next.js page cache — fix by ensuring `revalidatePath`
   is called after a transaction is added for a new ticker

**Confidence:** MEDIUM — root cause needs investigation when implementing. The fix is likely
small (a `revalidatePath` call or a wait on the background fetch), but cannot be specified
precisely without inspecting the actual data flow.

---

## Feature Detail: DCF Sensitivity Table

### Expected Behavior

On the DCF calculator page for a ticker (already at `/dcf/[ticker]`), below the existing
dual-column inputs/results panel, add a new section: "Sensitivity Analysis".

**Layout:**
A grid table with:
- Rows: Discount Rate, varying from `discountRate - 2%` to `discountRate + 2%` in 1% steps (5 rows)
- Columns: Terminal Growth Rate, varying from `terminalGrowthRate - 1%` to `terminalGrowthRate + 1%` in 0.5% steps (5 columns)
- Cells: Intrinsic Value per Share, computed by running `computeDcf` with varied parameters

**Cell formatting:**
- Show intrinsic value as a decimal number (e.g., `42.50`)
- Conditional coloring:
  - Green: cell value > current price (stock is undervalued at this assumption combo)
  - Red: cell value < current price (stock is overvalued at this assumption combo)
  - Neutral: no current price available
- Bold: the cell corresponding to the user's current inputs (the "base case")

**Why terminal growth rate on columns, not stage 1 growth:**
Terminal growth rate (the perpetuity rate) is the most impactful variable after discount rate
in a two-stage DCF. Stage 1 growth is more stable. The sensitivity table should show the two
most uncertain inputs.

**Implementation:**
- Pure client-side computation — call `computeDcf` in a nested loop (5 × 5 = 25 calls)
- Each call is microseconds; total computation is imperceptible
- No API calls, no DB writes
- Update the table reactively when user changes inputs (same `useMemo` pattern as the main result)

**Confidence:** HIGH — `computeDcf` already built. This is a display component over existing
computation.

---

## Feature Detail: Watchlist "In Depot" Indicator

### Expected Behavior

Each row in the watchlist table shows a small badge or icon when the user already holds
that ticker in any of their depots.

**UI:**
- A small badge (e.g., "Owned") or briefcase icon next to the ticker symbol
- Tooltip on hover: "You hold X shares across Y depots" (optional detail)
- Clicking the badge links to the depot page (optional — could also just be informational)

**Data source:**
The indicator requires knowing the user's current holdings across all depots. This is:
```
SELECT ticker FROM Transaction WHERE depotId IN (user's depots) AND type = 'BUY'
EXCEPT
SELECT ticker FROM Transaction WHERE depotId IN (user's depots) AND type = 'SELL' (with 0 remaining)
```

More practically: re-use the existing holdings computation, which already filters zero-quantity
positions. Pass a `Set<string>` of owned tickers as a prop to the watchlist table.

**Confidence:** HIGH — the data is already available from the existing holdings engine.
The UI addition is a conditional badge render on each watchlist row.

---

## Feature Detail: Multi-Currency Dividends

### Current State

The `Dividend` table has a `currency` field. The `Transaction` table also has a `currency` field.
The dividend calendar (`dividend-calendar-table.tsx`) currently exists but the rendering behavior
for mixed currencies needs verification.

### Expected Behavior

**In the dividend calendar:**
- Each row shows the dividend currency as received (`Dividend.currency`)
- The "Est. Payout" column shows the amount in the native dividend currency
- Do NOT convert to depot base currency (no FX source in the stack)
- If a user holds BASF.DE (dividend in EUR) and AAPL (dividend in USD), both appear with their
  respective currencies, not converted

**In the transaction form (when recording a DIVIDEND):**
- The `currency` field defaults to the ticker's stock currency (already set via `exchangeToCurrency`)
- User can override — this is already possible in the current form

**Schema note:**
`Dividend.currency` is already in the schema. This may already work correctly — the issue
is verifying the calendar table renders it and does not silently show a wrong currency.

**Confidence:** HIGH for schema readiness. LOW for actual current UI behavior — needs inspection
to confirm whether the currency is already displayed correctly or is being defaulted/ignored.

---

## Feature Dependencies (v2.0 Specific)

```
[PriceCache — daily OHLCV per ticker]
  └──required by──> [Sparklines in holdings/watchlist rows]
  (data exists for any ticker viewed since v1.0; new tickers show dashes initially)

[DepotSnapshot — daily depot market value]
  └──required by──> [Sparklines on depot dashboard cards]
  (snapshots written on transaction add + nightly job — already live from v1.1)

[Holdings computation — existing engine]
  └──required by──> [Dashboard aggregate totals]
  └──required by──> [Watchlist "In Depot" indicator]
  └──required by──> [Allocation chart]
  (already runs per depot; dashboard calls it across all depots)

[Transaction table — existing]
  └──required by──> [CSV export] (read-only serialization)
  └──required by──> [Transaction edit/delete] (PATCH/DELETE new endpoints)
  └──required by──> [Bulk transaction entry] (same POST endpoint, called N times)
  └──required by──> [CSV import] (same validation + POST endpoint)

[computeDcf — existing function]
  └──required by──> [DCF sensitivity table]
  (sensitivity table is a loop over computeDcf with varied parameters)

[AddTransactionDialog — existing component]
  └──required by──> [Quick-add repeat mode] (state addition to existing component)
  └──required by──> [Transaction edit dialog] (copy with pre-filled values)

[Navigation (AppShell + MobileBottomNav)]
  └──affected by──> [Navigation cleanup] (remove MobileBottomNav, remove pb-16)
```

### Dependency Notes

- **No new data sources required** for any v2.0 feature. All data exists in the stack.
- **CSV import** is the only feature with a new API endpoint complexity (parsing, preview,
  batch write). Everything else touches existing endpoints or is pure UI.
- **Dashboard aggregate totals** must handle the case where a user has zero depots gracefully
  (show empty state, not a computation error).
- **Sparklines** depend on `PriceCache` having data for the ticker. For brand-new tickers,
  sparklines will be absent initially — this is acceptable (show dashes or nothing).
- **Multi-row entry** and **CSV import** are complementary, not alternatives. Multi-row is for
  interactive entry; CSV is for file-based bulk load.

---

## Build Sequencing for v2.0

Ordered by dependency depth (independent features first):

### Phase 1: Fixes and Zero-Dependency Additions (Low Risk)

These have no new data dependencies and change existing components minimally:
- Remove mobile bottom nav (pure deletion)
- Transaction edit / delete (new API endpoints + repurpose existing form)
- Quick-add repeat mode (state change only in AddTransactionDialog)
- Watchlist "In Depot" indicator (join existing holdings with watchlist, badge in UI)
- Multi-currency dividend display verification/fix
- Valuation loading bug fix

### Phase 2: Display Enhancements (New Components on Existing Data)

These add new UI over data that already exists:
- Sparklines in holdings table and watchlist table (PriceCache data already exists)
- DCF sensitivity table (computeDcf already exists)

### Phase 3: Dashboard (Aggregation)

Combines holdings engine across multiple depots — higher computation surface but no new data:
- Dashboard aggregate KPIs (total value, P&L, allocation chart)
- Dashboard depot card sparklines (DepotSnapshot data + sparkline component from Phase 2)

### Phase 4: Bulk Data Entry (Most Complex UX)

These require the most new UI surface:
- CSV export (simpler — build first)
- Multi-row / spreadsheet transaction form
- CSV import with preview and validation

---

## Feature Prioritization Matrix

| Feature | User Value | Cost | Phase | Priority |
|---------|------------|------|-------|----------|
| Remove bottom nav | HIGH (frees 64px mobile) | TRIVIAL | 1 | P0 |
| Transaction edit / delete | HIGH (correctness) | LOW | 1 | P0 |
| Watchlist "In Depot" indicator | MEDIUM | LOW | 1 | P1 |
| Quick-add repeat mode | MEDIUM | LOW | 1 | P1 |
| Multi-currency dividend display | MEDIUM | LOW | 1 | P1 |
| Valuation loading bug fix | HIGH (correctness) | MEDIUM | 1 | P0 |
| Sparklines in holdings/watchlist | HIGH (daily-driver UX) | MEDIUM | 2 | P1 |
| DCF sensitivity table | HIGH (value investor tool) | LOW | 2 | P1 |
| Dashboard aggregate totals | HIGH (daily-driver UX) | MEDIUM | 3 | P1 |
| Allocation chart on dashboard | MEDIUM | LOW | 3 | P1 |
| Dashboard sparklines on depot cards | MEDIUM | LOW | 3 | P2 |
| CSV export | HIGH (data portability) | LOW | 4 | P1 |
| Multi-row transaction entry | MEDIUM | MEDIUM | 4 | P2 |
| CSV import | HIGH (onboarding) | HIGH | 4 | P2 |

---

## Sources

- Codebase inspection (ground truth): `src/components/app-shell.tsx`, `src/components/mobile-nav.tsx`,
  `src/components/add-transaction-dialog.tsx`, `src/components/dcf-calculator.tsx`,
  `src/components/holdings-table.tsx`, `src/components/transaction-history.tsx`,
  `src/app/(app)/dashboard/page.tsx`, `src/app/(app)/dcf/page.tsx`,
  `prisma/schema.prisma` — HIGH confidence
- Portfolio dashboard UX patterns: domain knowledge + WebSearch (2026) — MEDIUM confidence
- Sparkline UX conventions: FusionCharts, PatternFly design guidelines — MEDIUM confidence
- DCF sensitivity table standard: Wall Street Prep, Breaking Into Wall Street — HIGH confidence
  (stable finance domain knowledge)
- CSV import format conventions: Portfolio Performance manual, Pro Stock Tracker docs — MEDIUM confidence
- Multi-currency dividend patterns: AllInvestView, Sharesight documentation — MEDIUM confidence
- Recharts sparkline implementation: Recharts GitHub, DEV Community articles — MEDIUM confidence

---

*Feature research for: Value Investor Portfolio Tracker — v2.0 User Experience*
*Researched: 2026-02-27*
