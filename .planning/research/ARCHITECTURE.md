# Architecture Research

**Domain:** Depot Manager v2.0 — User Experience features integrated into existing Next.js 16 / Prisma / SQLite stack
**Researched:** 2026-02-27
**Confidence:** HIGH — based entirely on direct codebase inspection

---

## Existing Architecture Baseline

v2.0 adds to the established architecture, not replaces it. All existing patterns must be preserved.

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                              │
│  ┌──────────────┐  ┌───────────────────┐  ┌──────────────────────┐  │
│  │  AppShell    │  │  Client Components│  │  fetch() API calls   │  │
│  │  (sidebar +  │  │  (depot-holdings- │  │  /api/depots/*/...   │  │
│  │  Sheet nav + │  │   section,        │  │  /api/dcf/:ticker    │  │
│  │  bottom nav) │  │   watchlist-table,│  │  /api/watchlist/...  │  │
│  └──────────────┘  │   dcf-calculator) │  └──────────────────────┘  │
└───────────────┬────┴───────────────────┴──────────────────────────┬─┘
                │  Next.js 16 App Router (RSC + Client boundary)    │
┌───────────────▼──────────────────────────────────────────────────▼─┐
│                    Server (RSC + API Routes)                         │
│  ┌──────────────────┐  ┌──────────────────┐  ┌─────────────────┐    │
│  │  RSC Pages       │  │  API Route       │  │  Service Layer  │    │
│  │  (dashboard,     │  │  Handlers        │  │  (stock/service │    │
│  │   depots/[id],   │  │  /api/depots/..  │  │   getCachedQuote│    │
│  │   watchlist,     │  │  /api/watchlist/ │  │   SWR, warm)    │    │
│  │   dividends,     │  │  /api/dcf/...    │  └────────┬────────┘    │
│  │   dcf/[ticker])  │  └──────────────────┘           │             │
│  └──────────┬───────┘                                  │             │
│             │  computeHoldings()                       │             │
│             │  computeCashBalance()                    │             │
│             │  computePerformanceTimeline()            │             │
└─────────────▼──────────────────────────────────────────▼────────────┘
┌─────────────────────────────────────────────────────────────────────┐
│                    Data Layer                                         │
│  ┌──────────────┐  ┌───────────────────┐  ┌──────────────────────┐  │
│  │  Prisma ORM  │  │  PriceCache       │  │  FundamentalsCache   │  │
│  │  SQLite      │  │  (ticker+date PK) │  │  (ticker PK, 7d TTL) │  │
│  │  (primary)   │  │  (24h TTL, series)│  │                      │  │
│  └──────────────┘  └───────────────────┘  └──────────────────────┘  │
│                                                                       │
│  Providers: Yahoo Finance v3 (primary) → Finnhub (fallback)          │
└─────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities (Existing)

| Component | Responsibility | Pattern |
|-----------|----------------|---------|
| RSC Page (`depots/[id]/page.tsx`) | Fetch all data server-side; serialize Decimal→string at RSC boundary; pass plain objects to client components | Server component, no useState |
| `DepotHoldingsSection` | Client wrapper for holdings + transaction dialog; calls `router.refresh()` after mutations | Client component, owns loading state |
| `DepotPerformanceSection` | Fetches `/api/depots/:id/performance` client-side after mount; owns chart state | Client component, async fetch on mount |
| `getCachedQuoteSWR` | Return cached price immediately; schedule background refresh via `after()` if stale | Never blocks RSC render |
| `computeHoldings()` | Pure WACB replay over sorted transaction log | No I/O, called server-side |
| `computePerformanceTimeline()` | Async: replays transactions + reads PriceCache + Yahoo historical backfill | Called from API route only |

### RSC Boundary Rule (Critical)

`Prisma.Decimal` and `BigInt` objects cannot cross the RSC→Client boundary. All server components call `.toFixed(n)` or `.toString()` before passing data as props. This is established convention throughout the codebase and **all v2.0 additions must follow it**.

---

## New Feature Integration Analysis

### Feature 1: Dashboard Aggregation (Total Value, P&L, Allocation)

**What changes:** The existing `dashboard/page.tsx` is a simple RSC showing depot cards with transaction counts. v2.0 needs total value, total P&L, and allocation data across all depots.

**Integration approach:** Extend the RSC page itself — no new API route. The pattern mirrors what `depots/[id]/page.tsx` does for one depot, applied to N depots.

**Data flow:**
```
dashboard/page.tsx (RSC)
  → prisma.depot.findMany({ where: { ownerId } })
  → prisma.transaction.findMany({ where: { depotId: { in: depotIds } } })
  → computeHoldings(txns) per depot  — pure, server-side
  → collect unique tickers across all depots
  → Promise.all(tickers.map(t => getCachedQuoteSWR(t)))   — SWR, non-blocking
  → aggregate: totalValue, totalCost, unrealizedPnl, allocation per ticker
  → serialize all Decimals → strings
  → render <DashboardSummaryCards /> + <AllocationChart /> + depot cards
```

**New components needed:**
- `src/components/dashboard-summary-cards.tsx` — client component, KPI cards for total value, total P&L, P&L%, total cash
- `src/components/allocation-chart.tsx` — Recharts `PieChart` showing % allocation by ticker; client component, receives pre-computed `{ ticker, pct, value }[]`

**Modified files:**
- `src/app/(app)/dashboard/page.tsx` — extend RSC query logic; no schema changes

---

### Feature 2: Sparklines

**What changes:** Small inline price-trend charts in holdings rows, watchlist rows, and depot cards.

**Integration approach:** `PriceCache` already stores a date-series — the data exists. A single batch query fetches 30 days of prices for all tickers at once.

**Data flow for sparklines:**
```
RSC page (depot or watchlist)
  → prisma.priceCache.findMany({
      where: { ticker: { in: tickers }, date: { gte: 30daysAgo } },
      orderBy: { date: 'asc' },
      select: { ticker, date, close }
    })                                          — one DB call for all tickers
  → build sparklineData: Map<ticker, number[]>  — close prices in date order
  → serialize: Record<ticker, number[]>
  → pass alongside existing holdings/watchlist props
```

**Rendering:** Recharts `<LineChart>` with no axes, no tooltip, fixed 40px height. The project already uses Recharts for `DepotPerformanceChart`. The sparkline chart is the same library in minimal form.

**New components needed:**
- `src/components/sparkline-chart.tsx` — pure presentational, takes `data: number[]`, renders 40×100px Recharts line — reused in HoldingsTable, WatchlistTable, and DashboardDepotCard

**Modified files:**
- `src/app/(app)/depots/[id]/page.tsx` — add 30-day PriceCache batch query; extend `HoldingRow` with `sparklineData: number[]`
- `src/app/(app)/watchlist/page.tsx` — same
- `src/components/holdings-table.tsx` — add `sparklineData?: number[]` to `HoldingRow`; render SparklineChart in row
- `src/components/watchlist-table.tsx` — add `sparklineData?: number[]` to `WatchlistRow`

**No schema changes required.**

---

### Feature 3: Navigation Cleanup (Remove Bottom Nav, Reduce Clicks)

**What changes:** `MobileBottomNav` is removed. The hamburger-Sheet pattern already provides full mobile navigation. The bottom nav is redundant.

**Integration approach:** Pure deletion with a layout fix.

**Modified files:**
- `src/components/app-shell.tsx` — remove `import { MobileBottomNav }` and `<MobileBottomNav />` render; remove `pb-16 md:pb-0` from `<main>` (this padding exists solely to avoid overlap with the fixed bottom nav bar)
- `src/components/mobile-nav.tsx` — delete file

**No new files. No schema changes.**

---

### Feature 4: Multi-Row Spreadsheet Transaction Entry + Quick-Add Repeat

**What changes:** Replace the single-row `AddTransactionDialog` with a multi-row spreadsheet form. Quick-add repeat mode keeps the dialog open post-submit, pre-filling date and type.

**Integration approach:** The existing `POST /api/depots/:id/transactions` handles one transaction. A new bulk endpoint accepts an array to avoid N sequential client-side fetches and to run cache warming once.

**New API route — bulk creation:**
```
POST /api/depots/:id/transactions/bulk
Body: { transactions: TransactionPayload[] }
Response: { created: number; errors: Array<{ index: number; error: string }> }

Server:
  → canWrite auth check (same helper as single route)
  → validate each row with CreateTransactionSchema (import from shared module)
  → prisma.$transaction([...creates])  — atomic batch insert
  → collect new tickers → warmTickerCache in after()
```

**New components needed:**
- `src/components/multi-row-transaction-form.tsx` — "use client"; each row is a mini-form with type, ticker, date, qty, price, fees, currency; add/remove rows; submit calls bulk endpoint; quick-add repeat mode is local state (clear qty/price after submit, keep ticker+date+type)

**New files:**
- `src/app/api/depots/[id]/transactions/bulk/route.ts`
- `src/components/multi-row-transaction-form.tsx`

**Modified files:**
- `src/components/depot-holdings-section.tsx` — swap `AddTransactionDialog` for `MultiRowTransactionForm`

**No schema changes.** Single-add route remains for backward compat.

---

### Feature 5: CSV Import and Export

**CSV Export (simpler):**
```
GET /api/depots/:id/transactions?format=csv
  → canRead auth check
  → fetch all transactions for depot
  → serialize to CSV (papaparse on server or manual join)
  → return Response with Content-Type: text/csv, Content-Disposition: attachment
```
Triggered by a download button in `DepotHoldingsSection` using an `<a href="..." download>` link.

**CSV Import (client-parse + server-confirm):**
```
User selects CSV file in CsvImportDialog
  → papaparse (browser) parses file → array of row objects
  → CsvImportDialog renders preview table showing parsed rows + validation errors
  → user confirms → POST /api/depots/:id/transactions/bulk (reuse existing)
  → router.refresh()
```

Client-side parsing avoids multipart complexity on the server and gives users a chance to review before committing. The bulk endpoint is already needed for the multi-row form (Feature 4), so no additional API work.

**New files:**
- `src/components/csv-import-dialog.tsx` — file input, papaparse parse, preview table, confirm/cancel

**Modified files:**
- `src/components/depot-holdings-section.tsx` — add Import and Export buttons
- `src/app/api/depots/[id]/transactions/route.ts` — add CSV export via `?format=csv` query param (or separate route file)

**No schema changes.**

---

### Feature 6: Transaction Editing and Correction

**What changes:** The existing `TransactionHistory` is a read-only table. Add edit (via dialog) and delete (with confirm) per row.

**New API routes needed:**
```
PUT /api/depots/:id/transactions/:txnId
  → canWrite auth check
  → validate with CreateTransactionSchema
  → prisma.transaction.update({ where: { id: txnId, depotId: id } })

DELETE /api/depots/:id/transactions/:txnId
  → canWrite auth check
  → prisma.transaction.delete({ where: { id: txnId, depotId: id } })
```

**Modified files:**
- `src/components/transaction-history.tsx` — add edit button (opens pre-filled dialog) and delete button (inline confirm) per row
- `TransactionRow` interface already has `id` — no interface changes needed

**New files:**
- `src/app/api/depots/[id]/transactions/[txnId]/route.ts` — PUT and DELETE handlers

**No schema changes.**

---

### Feature 7: Valuation Loading Bug Fix (Blank Until Page Refresh)

**What the bug is:** When a new ticker is added via BUY transaction, the holding row shows no price/KPIs until a manual page refresh.

**Likely root cause:** The `router.refresh()` call in `DepotHoldingsSection.handleAdded()` triggers RSC re-render. The RSC calls `getCachedQuoteSWR()` for the new ticker. `getCachedQuoteSWR` returns `null` for never-cached tickers (no cache entry exists) and schedules `warmTickerCache` via `after()`. The `after()` callback runs _after_ the RSC response is sent, meaning the RSC render that follows `router.refresh()` shows null — and the client never learns that fresh data became available.

**Fix approach:**

In the transactions POST handler (`/api/depots/[id]/transactions/route.ts`), the current code:
```typescript
if (existingCache === null) {
  await warmTickerCache(ticker);   // awaited — correct
} else {
  after(async () => { await warmTickerCache(ticker); });  // background — correct for stale
}
```

This logic is correct: new tickers are synchronously warmed before the 201 response. The issue is that `getCachedQuoteSWR` on the _subsequent_ RSC render may still return `null` if the cache write and the `router.refresh()` RSC render race (possible under load, not guaranteed).

**Targeted fix:** After the POST 201 response, `DepotHoldingsSection` calls `router.refresh()`. Add a single retry: if the new holding has `currentPrice === null` after the refresh, wait 1.5s and call `router.refresh()` once more. This handles the race without architectural change.

**Modified files:**
- `src/components/depot-holdings-section.tsx` — add post-refresh null-price detection and single delayed retry
- `src/app/api/depots/[id]/transactions/route.ts` — verify the `await warmTickerCache` path is not accidentally `after()`-ed

**No schema changes.**

---

### Feature 8: DCF Sensitivity Table

**What changes:** A growth-rate × discount-rate matrix below the existing DCF results panel. Each cell shows intrinsic value per share.

**Integration approach:** `computeDcf()` is already a pure synchronous function in `src/lib/dcf.ts`. The sensitivity table is entirely client-side computation — no API calls, no DB reads, no new routes.

**Data flow:**
```
DcfCalculator (existing client component)
  → user has baseFcf, sharesOutstanding, stage1Years, stage2Years set
  → renders <DcfSensitivityTable inputs={...} currentPrice={currentPrice} />
  → SensitivityTable defines growthRate axis [0%, 5%, 10%, 15%, 20%]
    and discountRate axis [6%, 8%, 10%, 12%, 15%]
  → each cell = computeDcf({ ...inputs, growthRate1: row, discountRate: col })
  → color by margin of safety (green = upside vs current price, red = downside)
```

**New components needed:**
- `src/components/dcf-sensitivity-table.tsx` — client component; accepts `DcfInputs` minus the two axes + `currentPrice`; renders N×M grid; uses `computeDcf()` from `src/lib/dcf.ts`

**Modified files:**
- `src/components/dcf-calculator.tsx` — add `<DcfSensitivityTable>` below the results panel; pass current inputs

**No schema changes. No API changes.**

---

### Feature 9: Watchlist "In Depot" Indicator

**What changes:** Watchlist rows show a visual indicator when the user already holds that stock in any of their depots.

**Integration approach:** The watchlist RSC page can cross-reference holdings without any new API or schema — it has auth context and Prisma access.

**Data flow:**
```
watchlist/page.tsx (RSC)
  → [existing] fetch watchlist entries + prices + fundamentals
  → [new] prisma.depot.findMany({ where: { ownerId: userId } })
  → [new] prisma.transaction.findMany({ where: { depotId: { in: depotIds } } })
  → [new] computeHoldings() per depot → collect Set<ticker> of all held tickers
  → add inDepot: boolean to each WatchlistRow based on set membership
```

**Modified files:**
- `src/app/(app)/watchlist/page.tsx` — add held-tickers cross-reference (3 extra queries, all cheap)
- `src/components/watchlist-table.tsx` — add `inDepot: boolean` to `WatchlistRow` interface; render a badge/icon on true rows

**No schema changes. No new API routes.**

---

### Feature 10: Multi-Currency Dividends

**What changes:** The `Dividend` and `Transaction` tables already have `currency` fields. The display layer currently ignores them and assumes depot currency. Fix the display to show actual dividend currency.

**Integration approach:** Display fix, no model changes.

**What to change:**
- Dividend calendar table: show `amount currency` per row (e.g. "1.20 USD") instead of using depot currency for all
- Per-currency subtotals: group by currency when summing expected payout totals
- `AddTransactionDialog` for DIVIDEND type: auto-fill `currency` field from the holding's known currency (already available in `sellOptions` passed from the depot page — extend that object with currency)

**Modified files:**
- `src/components/dividend-calendar-table.tsx` — show currency per row; per-currency sum groups instead of single total
- `src/components/add-transaction-dialog.tsx` — when DIVIDEND type is selected and ticker chosen from sellOptions, set currency from holding's currency
- `src/app/(app)/depots/[id]/page.tsx` — extend `sellOptions` shape to include `currency: string`

**No schema changes. No new API routes.**

---

## Component Boundaries Summary: New vs Modified

### New Files

| File | Type | Purpose |
|------|------|---------|
| `src/components/dashboard-summary-cards.tsx` | Client component | Total value, P&L, P&L% KPI cards across all depots |
| `src/components/allocation-chart.tsx` | Client component | Recharts PieChart for ticker/depot allocation |
| `src/components/sparkline-chart.tsx` | Client component | 40px Recharts line, no axes — reused in all table rows |
| `src/components/multi-row-transaction-form.tsx` | Client component | Spreadsheet N-row transaction entry with quick-add repeat |
| `src/components/csv-import-dialog.tsx` | Client component | CSV file upload, papaparse parse, preview table, confirm |
| `src/components/dcf-sensitivity-table.tsx` | Client component | Growth × discount rate matrix using computeDcf() |
| `src/app/api/depots/[id]/transactions/bulk/route.ts` | API route | Atomic batch transaction creation |
| `src/app/api/depots/[id]/transactions/[txnId]/route.ts` | API route | PUT (update) and DELETE single transaction |

### Modified Files

| File | Change Summary |
|------|----------------|
| `src/app/(app)/dashboard/page.tsx` | Cross-depot aggregation query; pass data to new summary + allocation components |
| `src/app/(app)/watchlist/page.tsx` | Add sparkline batch query; add held-tickers cross-reference; extend WatchlistRow |
| `src/app/(app)/depots/[id]/page.tsx` | Add 30-day PriceCache batch for sparklines; extend sellOptions with currency |
| `src/components/app-shell.tsx` | Remove MobileBottomNav import and render; remove pb-16 from main |
| `src/components/mobile-nav.tsx` | Delete entire file |
| `src/components/holdings-table.tsx` | Add `sparklineData?: number[]` to HoldingRow; render SparklineChart |
| `src/components/watchlist-table.tsx` | Add sparklineData and inDepot to WatchlistRow; render both |
| `src/components/transaction-history.tsx` | Add edit/delete actions per row |
| `src/components/depot-holdings-section.tsx` | Swap AddTransactionDialog for MultiRowTransactionForm; add CSV import/export buttons; add null-price retry logic |
| `src/components/dcf-calculator.tsx` | Add DcfSensitivityTable below results panel |
| `src/components/dividend-calendar-table.tsx` | Per-currency display and subtotals |
| `src/components/add-transaction-dialog.tsx` | Auto-fill currency for DIVIDEND from sellOptions currency |
| `src/app/api/depots/[id]/transactions/route.ts` | Verify/fix cache warming logic; add CSV export via query param |

---

## Data Flow Patterns

### Pattern 1: RSC-First with Decimal Serialization

Every new page feature follows this invariant without exception:

```typescript
// In RSC page:
const data = await prisma.something.findMany(...)
const serialized = data.map(row => ({
  amount: row.amount.toFixed(2),          // Prisma.Decimal → string
  bigIntField: row.bigIntField?.toString() ?? null,  // BigInt → string | null
}))
return <ClientComponent data={serialized} />

// In client component Props interface:
interface Props { amount: string }  // never Decimal, never BigInt
```

TypeScript does not catch Decimal-at-boundary violations — it is a silent runtime null. All interface types for cross-boundary props use `string | null`, never `Prisma.Decimal`.

### Pattern 2: SWR-Style Price Fetching (Never Blocking)

New pages that need current prices use `getCachedQuoteSWR`, never `getCachedQuote`:

```typescript
// Correct — non-blocking, returns cached value immediately:
const quotes = await Promise.all(tickers.map(t => getCachedQuoteSWR(t)))

// Wrong — may block RSC render on provider call for never-cached tickers:
const quotes = await Promise.all(tickers.map(t => getCachedQuote(t)))
```

`getCachedQuoteSWR` returns `null` for never-cached tickers and `last known value` for stale tickers. Both are acceptable — the UI shows N/A for null and the price updates on next render.

### Pattern 3: Batch DB Reads (No N+1)

The depot page demonstrates the correct pattern:
```typescript
// Correct: one query for all tickers
const fundamentalsRows = await prisma.fundamentalsCache.findMany({
  where: { ticker: { in: tickers } }
})
const fundamentalsMap = new Map(fundamentalsRows.map(r => [r.ticker, r]))
```

Dashboard aggregation, sparkline batch queries, and the "In Depot" cross-reference all use this pattern. Never call per-ticker queries in a loop.

### Pattern 4: Client Section Components Isolate State

Heavy client features (performance chart, DCF calculator, multi-row form) are wrapped in a "section" client component. The RSC page handles data fetching and passes serialized props down. The section component owns all client-side state, loading indicators, and post-mutation refreshes.

```
RSC page              → fetches data, serializes, renders layout
  └─ *Section (client) → owns useState, owns router.refresh(), owns async mutations
       └─ *Table or *Chart (client) → pure presentational, receives plain props
```

### Pattern 5: canWrite / canRead Authorization Pattern

All API routes that modify depot data use the established helper pattern:
```typescript
async function canWrite(depotId: string, userId: string): Promise<boolean> {
  const depot = await prisma.depot.findFirst({
    where: { id: depotId, OR: [
      { ownerId: userId },
      { shares: { some: { userId, accessLevel: 'write' } } },
    ]},
    select: { id: true },
  });
  return depot !== null;
}
```

The bulk route and per-transaction edit/delete routes must copy this exact pattern. Never skip it.

---

## Build Order (Dependency Graph)

```
Independent (can build in any order):
  1. Navigation Cleanup         — subtractive, no deps, safe first
  2. Valuation Bug Fix          — single API route + client retry, no deps
  3. DCF Sensitivity Table      — pure client computation, no deps except existing dcf.ts
  4. Multi-Currency Dividends   — data exists, display fix only
  5. Watchlist "In Depot"       — extends RSC page, no new components needed

Leaf components first (needed by consumers):
  6. SparklineChart component   — leaf component, no deps

Infrastructure before consumers:
  7. Bulk Transaction API       — required by features 8 and 9
  8. Transaction Editing        — new route + table UI; independent of 7 but logical sibling

Feature-level (consume earlier infrastructure):
  9. Dashboard Aggregation      — uses SparklineChart (step 6); extends dashboard RSC
  10. CSV Import/Export         — uses Bulk API (step 7); adds CSV dialog
  11. Multi-Row Transaction Form — uses Bulk API (step 7); replaces AddTransactionDialog
```

**Critical path:** Steps 1–6 are independent of each other. Steps 9–11 depend on steps 6–7 respectively.

---

## Scaling Considerations

The app targets a small closed group (under 50 users). The scaling table below reflects architectural hygiene notes, not growth planning.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| Current (<50 users) | All current patterns adequate; SQLite and on-demand computation are fine |
| 50–500 users | Dashboard aggregation query grows with depot count; consider reading from `DepotSnapshot` table (already in schema) for totals |
| 500+ users | SQLite write contention becomes a concern; migrate to PostgreSQL via Prisma |

The `DepotSnapshot` table exists in `prisma/schema.prisma` and is populated nightly. For the dashboard, reading the most-recent snapshot per depot would replace the full transaction-replay approach if performance becomes a concern.

---

## Anti-Patterns

### Anti-Pattern 1: Calling getCachedFundamentals in a Loop

**What people do:** When adding sparklines or new KPI display, iterate over tickers and call `getCachedFundamentals(ticker)` per ticker inside the RSC page.

**Why it's wrong:** Each call is a separate DB query. 20 holdings = 20 serial queries where one `findMany` suffices. The depot page already demonstrates the correct batch pattern.

**Do this instead:** `prisma.fundamentalsCache.findMany({ where: { ticker: { in: tickers } } })` then build a Map.

### Anti-Pattern 2: Crossing the RSC Boundary with Decimal Objects

**What people do:** Pass a `Prisma.Decimal` prop from a server component to a client component.

**Why it's wrong:** Next.js silently drops non-serializable values at the RSC boundary, causing null values with no console error. TypeScript does not detect this.

**Do this instead:** Always call `.toFixed(n)` before passing. All `Props` interfaces for client components use `string | null`, never `Decimal`.

### Anti-Pattern 3: Dashboard Aggregation Client-Side via API Requests

**What people do:** Fetch each depot's data via separate client-side API calls in a useEffect, then aggregate in the browser.

**Why it's wrong:** N network requests with sequential loading states. The RSC page has direct Prisma access and auth context — there is no reason to add the network hop.

**Do this instead:** Aggregate in the RSC page function. Only the rendered summary cards need to be client components (for any interactive elements).

### Anti-Pattern 4: New API Routes for Data Fetchable Directly in RSC

**What people do:** Create `/api/dashboard/summary` because the data "feels like an API."

**Why it's wrong:** Dashboard page is an RSC. RSC pages can query Prisma directly. An extra API route adds an HTTP round-trip, JSON serialization, and an auth check.

**Do this instead:** Query Prisma directly in the RSC page function. Only use API routes when a client component needs data _after_ initial render (performance chart pattern) or for mutations.

### Anti-Pattern 5: Bulk CSV Import via Server-Side CSV Parsing

**What people do:** Accept a multipart/form-data file upload to the server and parse the CSV there.

**Why it's wrong:** Adds multipart parsing complexity to the server. Users cannot see or fix validation errors before data is committed. The server must hold the file in memory.

**Do this instead:** Parse CSV client-side with papaparse, render a preview table for user confirmation, then submit the validated rows as a JSON array to the existing bulk endpoint.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Yahoo Finance v3 | `YahooFinance` class via `yahoo-provider.ts`; wrapped by service layer | No changes for v2.0 |
| Finnhub | `finnhub-provider.ts`; fallback only | No changes for v2.0 |
| PriceCache (SQLite) | Batch reads via `prisma.priceCache.findMany` | Sparklines read existing date-series; no new writes |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| RSC page ↔ Client section components | Serialized plain objects as props | `.toFixed()` required — enforced by convention |
| Client components ↔ API routes | `fetch()` with JSON body | All existing routes remain unchanged |
| `computeDcf()` ↔ `DcfSensitivityTable` | Direct synchronous call in client component | Pure function, no I/O, safe to call N×M times per render |
| Bulk API route ↔ existing single-add route | `CreateTransactionSchema` from shared module | Import and reuse; do not duplicate validation logic |
| `CsvImportDialog` ↔ Bulk API | JSON body (parsed client-side) | No multipart; papaparse runs in browser |

---

## Sources

- Direct codebase analysis: `src/app/(app)/depots/[id]/page.tsx` — RSC data flow pattern, serialization convention
- Direct codebase analysis: `src/lib/stock/service.ts` — `getCachedQuoteSWR` / `warmTickerCache` behavior
- Direct codebase analysis: `src/app/api/depots/[id]/transactions/route.ts` — auth, schema, cache warming
- Direct codebase analysis: `src/lib/holdings.ts` — `computeHoldings`, `computeCashBalance`
- Direct codebase analysis: `src/lib/performance.ts` — `computePerformanceTimeline`
- Direct codebase analysis: `src/lib/dcf.ts` — `computeDcf`, pure function contract
- Direct codebase analysis: `src/components/dcf-calculator.tsx` — existing DCF UI patterns
- Direct codebase analysis: `src/components/app-shell.tsx` + `mobile-nav.tsx` — current navigation structure
- Direct codebase analysis: `prisma/schema.prisma` — full data model, existing `currency` fields on Dividend and Transaction

---

*Architecture research for: Depot Manager v2.0 User Experience*
*Researched: 2026-02-27*
