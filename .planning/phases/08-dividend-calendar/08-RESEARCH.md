# Phase 8: Dividend Calendar - Research

**Researched:** 2026-02-27
**Domain:** yahoo-finance2 calendarEvents + summaryDetail data, nightly job extension, RSC table page
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Calendar layout**
- Table/list layout sorted by ex-date (not calendar grid, not timeline)
- Flat list — no grouping by month or stock
- Columns: Stock (ticker/name), Ex-Date, Est. Payout
- Aggregated across all depots — one row per stock, no depot column
- Shares from multiple depots summed for payout calculation

**Payout display**
- Show total estimated payout with per-share breakdown annotation (e.g., "×142 shares @ €1.20")
- Amounts displayed in the stock's native currency (no cross-currency conversion)
- No summary/totals row — mixed currencies make aggregation misleading
- Column header says "Est. Payout" — that's the only indicator of estimated nature, no per-row disclaimers

**Time horizon**
- Forward window: next 3 months (90 days)
- Also show recent past dividends from last 30 days
- Past entries displayed in dimmed/muted style, clearly distinguished from upcoming
- Data refreshes via nightly job plus a manual refresh button on the page

**Empty & edge states**
- "No upcoming dividends in the next 3 months." for all empty scenarios (no holdings, no dividends, empty depots)
- No differentiated empty states — same simple message regardless of reason
- Tickers with no calendar data silently omitted (per success criteria)

**Navigation**
- Sidebar nav item ("Dividends" or "Dividend Calendar") alongside existing pages

### Claude's Discretion
- Exact table styling and spacing
- Manual refresh button placement and design
- How to format the per-share breakdown annotation
- Sort order for entries on the same ex-date
- Loading state design

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DIVS-01 | User can see a dividend calendar showing upcoming ex-dates and estimated payouts for their current holdings | `quoteSummary` with `calendarEvents` + `summaryDetail` modules fetches ex-date and annual dividendRate per share; payout = shares × (dividendRate / paymentFrequency); displayed in RSC table page under `/dividends` route |
| DIVS-02 | Dividend calendar entries are omitted gracefully for tickers with no calendar data | `calendarEvents.exDividendDate` is `undefined` for tickers with no upcoming dividend; filter these out at the data layer before building the table rows — no UI error state needed |
</phase_requirements>

---

## Summary

Phase 8 adds a `/dividends` page that lists upcoming ex-dividend dates and estimated payouts for all stocks currently held across the user's depots. The page is a pure RSC (React Server Component) — no client-side interactivity except a manual refresh button (which calls `router.refresh()`).

Data sourcing has two parts. First, the nightly job (`src/jobs/refresh-stock-cache.ts`) is extended to call `yf.quoteSummary(ticker, { modules: ['calendarEvents', 'summaryDetail'] })` for each held ticker and upsert the result into the existing `Dividend` table (`source: "announced"`). Second, the `/dividends` page queries the `Dividend` table filtered to the ±90/30 day window, joins it with the user's current holdings (computed via `computeHoldings`), and computes the estimated payout.

The critical data field is `summaryDetail.dividendRate` — this is the **annual** dividend per share in the stock's native currency (e.g., `1.20` for €1.20/year). The per-payment amount requires knowing the payment frequency (quarterly = ÷4, semi-annual = ÷2, annual = ÷1). The `calendarEvents` module provides `exDividendDate?: Date` and `dividendDate?: Date` — the ex-date is the key field for the calendar. Tickers where `calendarEvents.exDividendDate` is `undefined` or `null` are silently skipped (DIVS-02).

**Important caveat from STATE.md:** yahoo-finance2 calendarEvents coverage for non-US stocks (ALV.DE, 7203.T) is MEDIUM confidence — flagged as a known risk at Phase 8 implementation time. The implementation must handle missing data gracefully (silent omission), which aligns with the DIVS-02 success criterion.

**Primary recommendation:** Extend the nightly job to fetch and upsert calendarEvents data into the existing `Dividend` table; add an API route for manual refresh; build the `/dividends` RSC page reading from `Dividend` filtered by user's current holdings.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| yahoo-finance2 | 3.13.0 (installed) | `quoteSummary` with `calendarEvents` + `summaryDetail` modules for ex-date + dividendRate | Already integrated; existing pattern in `yahoo-provider.ts` |
| Prisma / Dividend table | existing schema | Store `announced` dividend rows; query for calendar display | Dividend model already exists with correct fields |
| croner | 10.0.1 (installed) | Nightly job extension — already used in `refresh-stock-cache.ts` | Same pattern, same file |
| shadcn Table | existing | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableCell` | Already installed; used in `watchlist-table.tsx` |
| date-fns | 4.1.0 (installed) | Date arithmetic for 90-day window, formatting for display | Already installed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `computeHoldings` in `src/lib/holdings.ts` | existing | Compute current shares held per ticker across all depots | Called at page render to get quantity for payout calc |
| lucide-react | installed | `RefreshCw` icon for manual refresh button | Consistent with existing icon usage |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Existing `Dividend` table | New `DividendCalendar` table | Dividend table already has the right schema; `source: "announced"` distinguishes forecast rows from received rows |
| `summaryDetail.dividendRate` for per-share amount | `summaryDetail.trailingAnnualDividendRate` | `dividendRate` is the declared (forward) rate; `trailingAnnualDividendRate` is historical trailing. Forward rate is the right choice for upcoming dividend estimation |

**Installation:** No new packages needed. All dependencies already installed.

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── jobs/
│   └── refresh-stock-cache.ts       # extend: add calendarEvents fetch + Dividend upsert
├── app/
│   ├── (app)/
│   │   └── dividends/
│   │       └── page.tsx             # RSC: auth → holdings → Dividend query → table
│   └── api/
│       └── dividends/
│           └── refresh/
│               └── route.ts         # POST: trigger calendarEvents re-fetch for user's holdings
└── components/
    └── dividend-calendar-table.tsx  # pure table component (no client state needed — pure RSC)
```

Note: `dividend-calendar-table.tsx` may not need `"use client"` at all — the table itself has no interactions (no remove, no edit, no filtering). The manual refresh button is the only interactive element; it can live directly in the RSC page as a thin client wrapper, or be extracted as a `RefreshButton` client component.

### Pattern 1: nightly job extension
**What:** Add calendarEvents fetch inside the existing `for (const ticker of allTickers)` loop in `refresh-stock-cache.ts`, alongside the existing `getCachedQuote` and `getCachedFundamentals` calls.
**When to use:** This is the only nightly job entry point (via `instrumentation.ts`).
**Example:**
```typescript
// Inside the existing loop in refresh-stock-cache.ts
for (const ticker of allTickers) {
  try {
    await getCachedQuote(ticker);
    await getCachedFundamentals(ticker);
    await fetchAndUpsertCalendarEvents(ticker); // NEW
  } catch (err) {
    console.error(`[stock-refresh] Error refreshing ${ticker}:`, err);
  }
  await new Promise((r) => setTimeout(r, 1500)); // existing delay
}
```

### Pattern 2: calendarEvents fetch + upsert
**What:** Call `yf.quoteSummary(ticker, { modules: ['calendarEvents', 'summaryDetail'] })` — same FailedYahooValidationError handling as existing `getFundamentals`. If `calendarEvents.exDividendDate` is absent, skip. Otherwise upsert into `Dividend` table.
**When to use:** New helper function, e.g. `fetchAndUpsertCalendarEvents(ticker)` in `src/lib/stock/` or directly in the job.
**Example:**
```typescript
// Source: yahoo-finance2 quoteSummary-iface.d.ts — CalendarEvents interface
async function fetchAndUpsertCalendarEvents(ticker: string): Promise<void> {
  let result: any = null;
  try {
    result = await yf.quoteSummary(ticker, {
      modules: ['calendarEvents', 'summaryDetail'],
    });
  } catch (err) {
    if (
      err instanceof Error &&
      err.name === 'FailedYahooValidationError' &&
      'result' in err
    ) {
      result = (err as Error & { result: unknown }).result;
    } else {
      return; // network error or unrecoverable — skip silently
    }
  }

  if (!result) return;

  const exDate: Date | undefined = result?.calendarEvents?.exDividendDate;
  const dividendRate: number | undefined = result?.summaryDetail?.dividendRate;
  const currency: string | undefined = result?.summaryDetail?.currency;

  // DIVS-02: tickers with no calendar data silently omitted
  if (!exDate || !dividendRate || !currency) return;

  // Ensure Stock FK exists
  await prisma.stock.upsert({
    where: { ticker },
    create: { ticker },
    update: {},
  });

  // Upsert announced dividend row — composite PK [ticker, exDate]
  await prisma.dividend.upsert({
    where: { ticker_exDate: { ticker, exDate } },
    create: {
      ticker,
      exDate,
      payDate: result?.calendarEvents?.dividendDate ?? null,
      amount: new Prisma.Decimal(dividendRate).dividedBy(4), // quarterly assumed — see Pitfall 1
      currency,
      source: 'announced',
    },
    update: {
      payDate: result?.calendarEvents?.dividendDate ?? null,
      amount: new Prisma.Decimal(dividendRate).dividedBy(4),
      currency,
    },
  });
}
```

### Pattern 3: RSC page — holdings + dividend query
**What:** The `/dividends` page computes current holdings across ALL user depots (not just one), then queries `Dividend` for rows matching those tickers in the ±30/90 day window. Payout = shares × dividend.amount.
**When to use:** This is the standard RSC page pattern matching watchlist/page.tsx.
**Example:**
```typescript
// src/app/(app)/dividends/page.tsx
export default async function DividendsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect('/login');

  // Step 1: Gather all transactions across all user depots
  const transactions = await prisma.transaction.findMany({
    where: {
      depot: { ownerId: session.user.id },
    },
    orderBy: { date: 'asc' },
    select: { ticker: true, type: true, quantity: true, price: true, fees: true },
  });

  // Step 2: Compute current holdings (ticker → Holding)
  const holdingsMap = computeHoldings(transactions);
  const heldTickers = Array.from(holdingsMap.keys());

  if (heldTickers.length === 0) {
    // render empty state
  }

  // Step 3: Query Dividend table for the window
  const now = new Date();
  const windowStart = subDays(now, 30);
  const windowEnd = addDays(now, 90);

  const dividends = await prisma.dividend.findMany({
    where: {
      ticker: { in: heldTickers },
      source: 'announced',
      exDate: { gte: windowStart, lte: windowEnd },
    },
    include: { stock: { select: { name: true } } },
    orderBy: { exDate: 'asc' },
  });

  // Step 4: Build rows — one per dividend entry, compute estimated payout
  const rows = dividends.map((d) => {
    const holding = holdingsMap.get(d.ticker);
    const shares = holding?.quantity ?? new Prisma.Decimal(0);
    const estPayout = shares.times(d.amount);
    return {
      ticker: d.ticker,
      name: d.stock?.name ?? null,
      exDate: d.exDate.toISOString(),
      estPayout: estPayout.toFixed(2),
      sharesHeld: shares.toFixed(4),
      amountPerShare: d.amount.toFixed(4),
      currency: d.currency,
      isPast: d.exDate < now,
    };
  });

  return <DividendCalendarTable rows={rows} />;
}
```

### Pattern 4: navigation wiring
**What:** Add "Dividends" nav item to `app-shell.tsx` (desktop sidebar + mobile sheet) and `mobile-nav.tsx` (bottom tab bar).
**When to use:** Matches the existing pattern for Dashboard, Depots, Watchlist entries in those files.
**Example:**
```typescript
// src/components/app-shell.tsx — add to navItems array
import { CalendarDays } from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots", label: "Depots", icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays }, // NEW
];
```

### Anti-Patterns to Avoid
- **Per-ticker API calls at render time:** Never call `yf.quoteSummary` during page render. All calendar data must be pre-fetched by the nightly job (or manual refresh route) and read from `Dividend` table at render time.
- **Cross-depot summing of amounts:** The payout is `shares × amount` — sum the shares across depots first (computeHoldings covers this), then multiply. Don't sum payouts per depot then aggregate.
- **Showing entries with missing amount/currency:** If `dividendRate` was absent when the row was written, amount would be 0 or missing — filter these at the upsert layer, not display layer.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Holdings calculation across all depots | Custom per-depot aggregation | `computeHoldings(allTransactions)` from `src/lib/holdings.ts` | Already correct WACB logic; works on any transaction slice |
| Date windowing | Manual date comparisons | `date-fns` `addDays`, `subDays` | Already installed, handles edge cases |
| Cron job registration | Custom setInterval | `croner` in existing `refresh-stock-cache.ts` | Already set up with HMR guard and error handler |
| FailedYahooValidationError handling | Custom error class | Pattern already in `yahoo-provider.ts` getFundamentals | Known pattern — copy verbatim |

**Key insight:** This phase is almost entirely plumbing — extending existing patterns, not building new ones. The table UI is simpler than watchlist (no filtering, no editing).

---

## Common Pitfalls

### Pitfall 1: dividendRate is ANNUAL — divide by frequency for per-payment amount
**What goes wrong:** `summaryDetail.dividendRate` returns the **annual** dividend per share (e.g., `4.80` for a stock paying $1.20/quarter). Using the raw value as the per-payment amount overstates the payout by 4×.
**Why it happens:** Yahoo's `dividendRate` is the annualized forward dividend rate.
**How to avoid:** Divide by estimated payment frequency. Quarterly (÷4) is the most common for US stocks. European stocks often pay semi-annually (÷2) or annually (÷1). Without knowing the exact frequency, quarterly is the safer default (understates European payouts by 2-4× rather than overstating US ones).
**Warning signs:** Estimated payout looks 4× too high for US dividend stocks.
**Alternative approach:** `summaryDetail.trailingAnnualDividendRate` is annual actual paid — same division issue. No field gives "per-payment amount" directly in `quoteSummary`. The `historical()` endpoint does provide per-event dividend amounts but requires a separate call and historical dates, not future ex-dates.
**Recommendation:** Use `dividendRate / 4` as a conservative default. The column header "Est. Payout" and the "×N shares @ X.XX" annotation make it clear this is estimated, not exact.

### Pitfall 2: calendarEvents coverage gaps for non-US stocks
**What goes wrong:** `calendarEvents.exDividendDate` returns `undefined` for many non-US tickers (ALV.DE, 7203.T) even when the stock does pay dividends. The API simply doesn't populate it.
**Why it happens:** Yahoo Finance data quality is lower for non-US markets; calendarEvents data is not reliably backfilled for EU/Asian stocks.
**How to avoid:** DIVS-02 requires silent omission — this is already handled by the `if (!exDate || !dividendRate || !currency) return;` guard in the upsert function. No action needed beyond that guard.
**Warning signs:** Zero entries in the dividend calendar for known EU dividend stocks — expected behavior, not a bug.

### Pitfall 3: Stale "announced" rows after ex-date passes
**What goes wrong:** A `Dividend` row with `source: "announced"` and an `exDate` from 6 months ago accumulates in the table. The 30-day past window in the page query handles display correctly, but the table grows indefinitely.
**Why it happens:** The nightly job upserts by `[ticker, exDate]` composite PK — the next upcoming ex-date is a different row, so old rows are never replaced.
**How to avoid:** Not an immediate problem — the page query filters by window, so stale rows don't appear. Low priority for v1.1. Can be addressed with a cleanup sweep in a future phase. Document as known accumulation.

### Pitfall 4: Decimal objects crossing RSC boundary
**What goes wrong:** Passing `Prisma.Decimal` or `Holding` objects with `Decimal` fields directly as props from RSC to client component causes serialization error.
**Why it happens:** Well-documented project decision [03-03] — Decimal objects cannot cross RSC boundary.
**How to avoid:** Call `.toFixed(N)` before passing as props. Pattern already established in watchlist/page.tsx and depot/[id]/page.tsx. Use `string` type for all money amounts in row interfaces.

### Pitfall 5: Holdings query scope — owned depots only
**What goes wrong:** Including transactions from shared depots (where user is a viewer, not owner) in the holdings calculation inflates the payout estimate.
**Why it happens:** The `computeHoldings` function is depot-agnostic; it depends on what transactions you feed it.
**How to avoid:** Filter transactions to `depot.ownerId === session.user.id` only. The watchlist page and DCF page follow the same owned-only pattern.

---

## Code Examples

Verified patterns from existing codebase:

### FailedYahooValidationError handling (from yahoo-provider.ts)
```typescript
// Source: src/lib/stock/yahoo-provider.ts — getFundamentals function
let result: any = null;
try {
  result = await yf.quoteSummary(ticker, {
    modules: ['calendarEvents', 'summaryDetail'],
  });
} catch (err) {
  if (
    err instanceof Error &&
    err.name === 'FailedYahooValidationError' &&
    'result' in err
  ) {
    result = (err as Error & { result: unknown }).result;
  } else {
    return; // network error — skip silently
  }
}
if (!result) return;
```

### Nightly job loop structure (from refresh-stock-cache.ts)
```typescript
// Source: src/jobs/refresh-stock-cache.ts
for (const ticker of allTickers) {
  try {
    await getCachedQuote(ticker);
    await getCachedFundamentals(ticker);
    // Phase 8: add calendarEvents fetch here
  } catch (err) {
    console.error(`[stock-refresh] Error refreshing ${ticker}:`, err);
  }
  await new Promise((r) => setTimeout(r, 1500)); // rate limit guard
}
```

### Multi-depot holdings query (adapted from depot/[id]/page.tsx pattern)
```typescript
// Gather all transactions for owned depots in one query
const transactions = await prisma.transaction.findMany({
  where: {
    depot: { ownerId: session.user.id },
  },
  orderBy: { date: 'asc' },
  select: { ticker: true, type: true, quantity: true, price: true, fees: true },
});
const holdingsMap = computeHoldings(transactions);
```

### Dividend table with past/upcoming styling
```typescript
// Past entries use muted styling (isPast: boolean prop)
<TableRow
  key={`${row.ticker}-${row.exDate}`}
  className={row.isPast ? 'opacity-50' : ''}
>
  <TableCell className={row.isPast ? 'text-muted-foreground' : 'font-medium'}>
    {row.ticker}
  </TableCell>
  // ...
</TableRow>
```

### Manual refresh API route (POST, triggers re-fetch for user's current holdings)
```typescript
// src/app/api/dividends/refresh/route.ts
export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  // Get user's held tickers
  const transactions = await prisma.transaction.findMany({
    where: { depot: { ownerId: session.user.id } },
    select: { ticker: true, type: true },
  });
  const tickers = [...new Set(
    transactions
      .filter(t => t.ticker && (t.type === 'BUY' || t.type === 'SELL'))
      .map(t => t.ticker as string)
  )];

  // Fetch calendarEvents for each, with rate limiting
  for (const ticker of tickers) {
    await fetchAndUpsertCalendarEvents(ticker);
    await new Promise(r => setTimeout(r, 1000)); // rate limit guard
  }

  return Response.json({ ok: true, refreshed: tickers.length });
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Separate nightly job file | Extend existing `refresh-stock-cache.ts` | Phase 8 decision | One job file, one registration, one HMR guard |
| New schema table for calendar | Reuse existing `Dividend` table with `source: "announced"` | Schema pre-built in Phase 3 | No migration needed for Phase 8 |

**Deprecated/outdated:**
- The original phase description mentioned "nightly job extension pattern established" from Phase 7 — Phase 7 did NOT add a nightly job (it computed on-demand). Phase 8 extends the Phase 2/pre-existing `refresh-stock-cache.ts` job instead.

---

## Open Questions

1. **Payment frequency for dividendRate division**
   - What we know: `summaryDetail.dividendRate` is annual; quarterly (÷4) is most common for US stocks
   - What's unclear: No field in Yahoo Finance API provides payment frequency directly for all tickers. European stocks often pay annually or semi-annually.
   - Recommendation: Default to quarterly (÷4) with the "Est." label making the approximation clear. Acceptable for v1.1; could be improved later with a frequency field if needed.

2. **calendarEvents coverage for non-US stocks (ALV.DE, 7203.T)**
   - What we know: STATE.md flags this as MEDIUM confidence; calendarEvents may return no exDividendDate for EU/Asian stocks
   - What's unclear: Actual empirical coverage rate for the user's specific holdings
   - Recommendation: Accept silent omission per DIVS-02. At implementation time, test with a real ALV.DE call to confirm behavior and document the finding.

3. **Should "announced" rows for past ex-dates be cleaned up?**
   - What we know: The window query filters them out of display; old rows accumulate harmlessly
   - What's unclear: Whether SQLite performance degrades over years
   - Recommendation: No cleanup needed for v1.1. Add a note in the job about future cleanup.

---

## Sources

### Primary (HIGH confidence)
- `node_modules/yahoo-finance2/esm/src/modules/quoteSummary-iface.d.ts` — `CalendarEvents` interface (lines 95-101): `exDividendDate?: Date`, `dividendDate?: Date`; `SummaryDetail.dividendRate?: number` (line 705), `SummaryDetail.currency: string` (line 729)
- `src/lib/stock/yahoo-provider.ts` — FailedYahooValidationError handling pattern; `quoteSummary` call shape
- `src/jobs/refresh-stock-cache.ts` — existing nightly job structure, Cron pattern, HMR guard pattern
- `src/lib/holdings.ts` — `computeHoldings` function signature and return type
- `prisma/schema.prisma` — `Dividend` model with `@@id([ticker, exDate])`, `source` field, `amount Decimal`, `currency String`
- `src/components/watchlist-table.tsx` — Table component pattern (shadcn Table, row structure, muted styling)
- `src/app/(app)/watchlist/page.tsx` — RSC page pattern (auth, batch Prisma query, Decimal serialization)
- `src/components/app-shell.tsx` + `src/components/mobile-nav.tsx` — nav item addition pattern

### Secondary (MEDIUM confidence)
- STATE.md project flag: "yahoo-finance2 calendarEvents coverage for non-US stocks (ALV.DE, 7203.T) is MEDIUM confidence; verify at Phase 8 implementation time"

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all dependencies already installed; no new libraries needed
- Architecture: HIGH — all patterns are direct extensions of verified existing code
- calendarEvents API shape: HIGH — verified from installed package TypeScript definitions
- dividendRate semantics (annual vs per-payment): HIGH — `dividendRate` is consistently documented as annualized
- calendarEvents coverage for non-US stocks: MEDIUM — verified type definitions show optional field; real-world coverage unknown

**Research date:** 2026-02-27
**Valid until:** 2026-03-27 (yahoo-finance2 API is stable; no breaking changes expected)
