# Phase 3: Transactions & P&L - Research

**Researched:** 2026-02-23
**Domain:** Portfolio accounting — weighted average cost basis (WACB) transaction log replay, Next.js API routes, Prisma Decimal arithmetic
**Confidence:** HIGH

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| TXN-01 | User can log buy/sell transactions (ticker, date, quantity, price, currency) | API route + form component pattern; Zod schema for validation; write-access guard (owner OR share accessLevel='write') |
| TXN-02 | App calculates current holdings, average cost basis, and unrealized P&L from the transaction log | WACB algorithm via transaction log replay; Prisma Decimal arithmetic; getCachedQuote for current price |
| TXN-03 | User can view transaction history per depot in chronological order | Prisma findMany ordered by date asc; table display component |
</phase_requirements>

---

## Summary

This phase introduces the core financial data model of the application: the transaction log and the derived holdings view. The Transaction model already exists in the schema (added pre-build to avoid the FK/currency retrofitting problem documented in STATE.md). Phase 3 implements the three missing pieces: the API endpoints to create and list transactions, the holdings computation engine, and the UI on the depot page.

The accounting method is **weighted average cost basis (WACB)**, which is the simplest correct method for this use case. FIFO/LIFO are explicitly out of scope per REQUIREMENTS.md. WACB is implemented as a pure in-memory computation that replays the chronologically-sorted transaction log — no derived state is stored in the database. On BUY: accumulate `totalCost = existingAvgCost * existingQty + buyQty * buyPrice`, then `newAvgCost = totalCost / newQty`. On SELL: quantity reduces, average cost stays unchanged. P&L = `(currentPrice - avgCost) * quantity`.

The existing project stack (Next.js 16, Prisma 7 with Decimal, Zod v4, react-hook-form, shadcn/ui) handles all pieces cleanly. The critical precision pitfall is that Prisma Decimal fields return `Decimal` objects — never use native JS `+`, `-`, `*`, `/` on them. Use `Decimal.plus()`, `.minus()`, `.times()`, `.dividedBy()` from `Prisma.Decimal` (which re-exports `runtime.Decimal`, the Decimal.js library).

**Primary recommendation:** Implement WACB replay in a pure `src/lib/holdings.ts` function, call it from the depot page Server Component after fetching transactions + current quotes, render holdings in a table. Add `POST /api/depots/[id]/transactions` for logging and `GET /api/depots/[id]/transactions` for history.

---

## Standard Stack

### Core (all already installed)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Prisma | 7.4.1 | Transaction ORM layer | Already in project; Transaction model pre-defined |
| Zod | 4.3.6 | Input validation schema | Already in project; used in all API routes |
| react-hook-form | 7.71.2 | Client-side form state | Already in project; used in depot create form |
| @hookform/resolvers | 5.2.2 | Zod resolver for RHF | Already in project |
| shadcn/ui (table) | latest | Holdings and history display | Already using shadcn; table is a standard add |
| date-fns | 4.1.0 | Date formatting | Already in project |
| Prisma.Decimal | via @prisma/client runtime | Precision arithmetic for financial calculations | Built into Prisma; no extra install |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn/ui table | via `pnpm dlx shadcn@latest add table` | Holdings table and transaction history table | Needed for Phase 3 display; not yet installed |
| shadcn/ui select | via `pnpm dlx shadcn@latest add select` | Transaction type dropdown (BUY/SELL) | Needed for form; not yet installed |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Prisma.Decimal for WACB math | Native JS numbers | Never — native float loses precision on financial data |
| Server Component for holdings display | Client Component + fetch | Server Component is simpler; no auth cookie forwarding needed (established pattern per STATE.md: [01-06]) |
| Route handler for transaction write | Server Action | Either works; Route Handler consistent with existing API pattern in this project |

**Installation:**
```bash
pnpm dlx shadcn@latest add table select
```
(No new npm dependencies needed — all computation uses Prisma.Decimal already in the runtime)

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── lib/
│   └── holdings.ts           # Pure WACB computation function — no DB, no HTTP
├── app/
│   └── api/
│       └── depots/
│           └── [id]/
│               └── transactions/
│                   └── route.ts   # GET (list) + POST (create)
├── app/
│   └── (app)/
│       └── depots/
│           └── [id]/
│               └── page.tsx       # Server Component — fetch txns + quotes + compute holdings
└── components/
    ├── add-transaction-dialog.tsx  # Client Component form (Dialog + react-hook-form + Zod)
    ├── holdings-table.tsx          # Pure display component (receives computed data)
    └── transaction-history.tsx     # Pure display component (receives txn list)
```

### Pattern 1: WACB Transaction Log Replay (Pure Function)

**What:** A pure TypeScript function that accepts a sorted array of transactions and returns current holdings (per ticker: quantity, avgCost, totalCost). No database access, no HTTP — just math.
**When to use:** Called from the depot page Server Component after fetching all transactions from DB.

```typescript
// Source: Domain knowledge — standard weighted average cost formula
// File: src/lib/holdings.ts

import { Prisma } from '@/generated/prisma/client';

export interface Holding {
  ticker: string;
  quantity: Prisma.Decimal;
  avgCost: Prisma.Decimal;    // per-share average cost basis
  totalCost: Prisma.Decimal;  // quantity * avgCost
}

interface TxnInput {
  ticker: string;
  type: string;   // 'BUY' | 'SELL'
  quantity: Prisma.Decimal;
  price: Prisma.Decimal;
  fees: Prisma.Decimal;
}

export function computeHoldings(
  transactions: TxnInput[]  // must be sorted by date ASC
): Map<string, Holding> {
  const holdings = new Map<string, Holding>();

  for (const txn of transactions) {
    const current = holdings.get(txn.ticker);

    if (txn.type === 'BUY') {
      const buyQty = txn.quantity;
      const buyPrice = txn.price;
      const buyFees = txn.fees;
      // Cost per share includes fees: (qty * price + fees) / qty
      const effectiveCostPerShare = buyQty.times(buyPrice).plus(buyFees).dividedBy(buyQty);

      if (!current || current.quantity.isZero()) {
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: buyQty,
          avgCost: effectiveCostPerShare,
          totalCost: buyQty.times(effectiveCostPerShare),
        });
      } else {
        const newQty = current.quantity.plus(buyQty);
        const newTotalCost = current.totalCost.plus(buyQty.times(effectiveCostPerShare));
        const newAvgCost = newTotalCost.dividedBy(newQty);
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: newQty,
          avgCost: newAvgCost,
          totalCost: newTotalCost,
        });
      }
    } else if (txn.type === 'SELL') {
      if (!current) continue; // SELL with no prior BUY — skip (defensive)
      const newQty = current.quantity.minus(txn.quantity);
      if (newQty.isNegative()) continue; // Oversell — defensive skip
      if (newQty.isZero()) {
        // Position fully closed: reset
        holdings.set(txn.ticker, {
          ticker: txn.ticker,
          quantity: new Prisma.Decimal(0),
          avgCost: new Prisma.Decimal(0),
          totalCost: new Prisma.Decimal(0),
        });
      } else {
        // avgCost stays unchanged on SELL (WACB rule)
        holdings.set(txn.ticker, {
          ...current,
          quantity: newQty,
          totalCost: newQty.times(current.avgCost),
        });
      }
    }
  }

  // Filter out zero-quantity holdings
  for (const [ticker, h] of holdings) {
    if (h.quantity.isZero()) holdings.delete(ticker);
  }

  return holdings;
}
```

### Pattern 2: Transaction API Route (Write)

**What:** POST endpoint that validates input, checks write authorization (owner OR share with accessLevel='write'), upserts the Stock FK, then creates the Transaction.
**When to use:** Called from the add-transaction form dialog.

```typescript
// Source: Established project pattern from src/app/api/depots/[id]/route.ts
// File: src/app/api/depots/[id]/transactions/route.ts

const CreateTransactionSchema = z.object({
  ticker: z.string().min(1).max(20).toUpperCase(),
  type: z.enum(['BUY', 'SELL']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),   // ISO date string from input[type=date]
  quantity: z.coerce.number().positive(),
  price: z.coerce.number().positive(),
  fees: z.coerce.number().min(0).default(0),
  currency: z.string().length(3),
  notes: z.string().max(500).optional(),
});

// Authorization guard: owner OR write-access share
async function canWrite(depotId: string, userId: string): Promise<boolean> {
  const depot = await prisma.depot.findFirst({
    where: {
      id: depotId,
      OR: [
        { ownerId: userId },
        { shares: { some: { userId, accessLevel: 'write' } } },
      ],
    },
    select: { id: true },
  });
  return depot !== null;
}
```

### Pattern 3: Server Component Holdings Display

**What:** Depot page Server Component fetches transactions, computes holdings via `computeHoldings()`, then fetches current quotes via `getCachedQuote()` in parallel, and passes computed data to pure display components.
**When to use:** Initial page render.

```typescript
// Source: Established pattern per STATE.md [01-06]: Server Components query Prisma directly
// File: src/app/(app)/depots/[id]/page.tsx

// 1. Fetch transactions (sorted by date asc for replay)
const transactions = await prisma.transaction.findMany({
  where: { depotId: id },
  orderBy: { date: 'asc' },
});

// 2. Compute holdings (pure function, no DB)
const holdings = computeHoldings(transactions);

// 3. Fetch current prices in parallel for all held tickers
const tickers = Array.from(holdings.keys());
const quotes = await Promise.all(tickers.map(t => getCachedQuote(t)));
const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

// 4. Compute P&L for display
const holdingsWithPnl = Array.from(holdings.values()).map(h => {
  const quote = quoteMap.get(h.ticker);
  const currentPrice = quote ? new Prisma.Decimal(quote.price) : null;
  const unrealizedPnl = currentPrice
    ? currentPrice.minus(h.avgCost).times(h.quantity)
    : null;
  return { ...h, currentPrice, unrealizedPnl };
});
```

### Pattern 4: Add Transaction Form (Client Component)

**What:** Dialog + react-hook-form + Zod schema + zodResolver. On submit, POST to `/api/depots/[id]/transactions`, then `router.refresh()`.
**When to use:** Add-transaction button on depot page.

```typescript
// Source: Established pattern from src/app/(app)/depots/new/page.tsx
// NOTE: uses react-hook-form (not plain FormData) because type=number coercion
// is needed for quantity, price, fees

const schema = z.object({
  ticker: z.string().min(1).max(20),
  type: z.enum(['BUY', 'SELL']),
  date: z.string().min(1),
  quantity: z.coerce.number().positive(),
  price: z.coerce.number().positive(),
  fees: z.coerce.number().min(0).default(0),
  currency: z.string().length(3).default('EUR'),
  notes: z.string().optional(),
});

// key RHF option for number inputs: register with valueAsNumber
// OR use z.coerce.number() which handles string→number at the Zod level
```

### Anti-Patterns to Avoid

- **Native JS arithmetic on Prisma Decimal fields:** `holding.quantity + txn.quantity` compiles but gives wrong results (type coercion to float). Always use `.plus()`, `.minus()`, `.times()`, `.dividedBy()`.
- **Storing derived state:** Never add `currentQuantity`, `avgCost`, or `totalPnl` as mutable columns on Transaction or Depot — violates the append-only log invariant established in STATE.md.
- **Re-fetching quotes inside computeHoldings:** Keep the function pure (no I/O). Fetch quotes separately and pass in.
- **Using `isPublic` to grant write access:** Write access requires `ownerId` match OR `shares.accessLevel='write'`. The `isPublic` flag only grants read visibility (established pattern per STATE.md [01-04]).
- **Negative quantity check on SELL:** A SELL that would produce negative quantity is a data error. Skip/log it — don't crash.
- **Sorting transactions in the computation function:** The caller must sort by `date ASC`. The function assumes sorted input. Sort at the Prisma query level with `orderBy: { date: 'asc' }`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Decimal arithmetic | Custom rounding functions | `Prisma.Decimal` (Decimal.js under the hood) | JS float arithmetic loses precision on financial data; `0.1 + 0.2 !== 0.3` |
| Form validation schema duplication | Separate client and server schemas | Single Zod schema imported in both | Type safety, single source of truth — established project pattern |
| Holdings table UI | Custom table with divs | `shadcn/ui table` component | Accessible, responsive, consistent with project UI |
| Ticker normalization | Manual string transforms | `z.string().toUpperCase()` in Zod schema | Handles at validation layer, not scattered |
| Write authorization check | Ad-hoc if/else chains | Shared `canWrite(depotId, userId)` helper | Reusable across POST transaction and future write endpoints |

**Key insight:** WACB computation is pure domain logic with zero external dependencies beyond Prisma.Decimal — it should not call any library. The only external dependency is the precision type (Decimal).

---

## Common Pitfalls

### Pitfall 1: Prisma Decimal Serialization to JSON

**What goes wrong:** `NextResponse.json()` silently drops Prisma `Decimal` fields (they are objects, not primitives). The client receives `null` or missing fields.
**Why it happens:** `JSON.stringify` doesn't know how to serialize `Decimal` objects.
**How to avoid:** Use `new Response(JSON.stringify(data, (_, v) => typeof v === 'bigint' ? v.toString() : (v instanceof Prisma.Decimal ? v.toString() : v)))` for any route returning transactions. Or call `.toFixed(8)` / `.toString()` on Decimal fields before returning.
**Warning signs:** Client receives `{}` or `null` where financial numbers should be.
**Note:** This is an established project pitfall from STATE.md [02-03] (BigInt serialization) — the same pattern applies to Decimal.

### Pitfall 2: Decimal Type on Client Side

**What goes wrong:** Passing `Prisma.Decimal` objects through server→client boundary (Server Component to Client Component via props) causes serialization errors.
**Why it happens:** Decimal objects are class instances — they cannot cross the RSC boundary.
**How to avoid:** Convert all `Prisma.Decimal` fields to `string` or `number` before passing as props to Client Components. Do this in the Server Component: `quantity: h.quantity.toFixed(6)`.
**Warning signs:** "Only plain objects can be passed to Client Components" error.

### Pitfall 3: `z.coerce.number()` with Empty String Defaults to 0

**What goes wrong:** An empty fees field submits an empty string, Zod coerces it to `0` which is valid — this is actually desired behavior for fees. But for `quantity` and `price`, an empty string would coerce to `0` and then fail `.positive()` — which IS the desired validation behavior.
**Why it happens:** `z.coerce.number()` calls `Number("")` → `0`.
**How to avoid:** Chain `.positive()` on quantity/price, `.min(0).default(0)` on fees. Test with empty form submission.
**Warning signs:** Transactions created with quantity=0 in the database.

### Pitfall 4: Transaction Date Time Zone

**What goes wrong:** A user picks date "2024-03-15" in a date input. Depending on browser timezone, `new Date("2024-03-15")` may be midnight UTC (correct) or midnight local time (gets stored as previous day in UTC).
**Why it happens:** `new Date("2024-03-15")` in ISO format is UTC midnight, but JavaScript date handling is inconsistent.
**How to avoid:** In the API route, parse date as ISO string and append `T00:00:00.000Z` before creating `new Date(...)`. Or use `new Date(dateString + 'T00:00:00.000Z')`. Store dates at UTC midnight.
**Warning signs:** Transactions appearing one day off in history view.

### Pitfall 5: Stock FK Constraint on Transaction Create

**What goes wrong:** Creating a Transaction without a pre-existing Stock record fails with a foreign key constraint error.
**Why it happens:** Transaction.ticker is a FK to Stock.ticker.
**How to avoid:** Always upsert Stock before creating Transaction (established pattern from STATE.md [02-02]: "FK upsert pattern: upsert Stock before PriceCache/FundamentalsCache").
**Warning signs:** `Foreign key constraint failed on the field: 'Transaction_ticker_fkey'`.

### Pitfall 6: SELL Without Prior BUY (Negative Position)

**What goes wrong:** If a SELL transaction exists but no corresponding BUY (e.g., imported data, correction), the WACB algorithm produces negative or NaN holdings.
**Why it happens:** Subtracting from zero.
**How to avoid:** Add a defensive check in `computeHoldings`: if `newQty.isNegative()`, skip the transaction and log a warning. Do not throw.
**Warning signs:** Negative quantities appearing in holdings table.

### Pitfall 7: Zod v4 `z.string().toUpperCase()` vs `.transform()`

**What goes wrong:** Zod v4 dropped the `.toUpperCase()` method that existed in some v3 configurations. Using `.transform(s => s.toUpperCase())` is the correct v4 approach.
**Why it happens:** Zod v4 API changes.
**How to avoid:** Use `z.string().min(1).max(20).transform(s => s.toUpperCase().trim())` for ticker field.
**Warning signs:** TypeScript error "Property 'toUpperCase' does not exist on ZodString".

---

## Code Examples

Verified patterns from official sources and codebase analysis:

### Prisma Decimal Arithmetic (verified from prismaNamespace.ts)

```typescript
// Source: /src/generated/prisma/internal/prismaNamespace.ts re-exports runtime.Decimal
import { Prisma } from '@/generated/prisma/client';

// Arithmetic methods (Decimal.js API)
const a = new Prisma.Decimal('100.50');
const b = new Prisma.Decimal('0.25');

a.plus(b)        // 100.75 (addition)
a.minus(b)       // 100.25 (subtraction)
a.times(b)       // 25.125 (multiplication)
a.dividedBy(b)   // 402 (division)
a.isZero()       // false
a.isNegative()   // false
a.toFixed(2)     // '100.50' (string for serialization)
a.toNumber()     // 100.5 (JS float — only for display, never for calculation)
```

### Transaction Create API Route Pattern (based on existing depot PATCH)

```typescript
// Source: Pattern from /src/app/api/depots/[id]/route.ts (POST → CREATE)

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;   // Next.js 16: params is a Promise
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const authorized = await canWrite(id, session.user.id);
  if (!authorized) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });

  const result = CreateTransactionSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: result.error.flatten() },
      { status: 400 }
    );
  }

  const { ticker, type, date, quantity, price, fees, currency, notes } = result.data;

  // FK: ensure Stock exists
  await prisma.stock.upsert({
    where: { ticker },
    create: { ticker },
    update: {},
  });

  const transaction = await prisma.transaction.create({
    data: {
      depotId: id,
      ticker,
      type,
      date: new Date(date + 'T00:00:00.000Z'),
      quantity: new Prisma.Decimal(quantity),
      price: new Prisma.Decimal(price),
      fees: new Prisma.Decimal(fees),
      currency,
      fxRate: new Prisma.Decimal(1),  // Phase 3: always 1; multi-currency in future phase
      notes: notes ?? null,
    },
  });

  // Serialize Decimal fields for JSON response
  return new Response(
    JSON.stringify(transaction, (_, v) =>
      v instanceof Prisma.Decimal ? v.toString() : v
    ),
    { status: 201, headers: { 'Content-Type': 'application/json' } }
  );
}
```

### Transaction GET (List) Pattern

```typescript
// Source: Pattern from GET /api/depots/[id] — read-access OR owner

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Read access: owner, isPublic, OR any share (read or write)
  const depot = await prisma.depot.findFirst({
    where: {
      id,
      OR: [
        { ownerId: session.user.id },
        { isPublic: true },
        { shares: { some: { userId: session.user.id } } },
      ],
    },
    select: { id: true },
  });
  if (!depot) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const transactions = await prisma.transaction.findMany({
    where: { depotId: id },
    orderBy: { date: 'asc' },
  });

  return new Response(
    JSON.stringify(transactions, (_, v) =>
      v instanceof Prisma.Decimal ? v.toString() : v
    ),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}
```

### Holdings Computation with P&L (Server Component usage)

```typescript
// Source: Pattern derived from getCachedQuote service layer (Phase 2)
// In depot page Server Component:

const transactions = await prisma.transaction.findMany({
  where: { depotId: id },
  orderBy: { date: 'asc' },
});

const holdingsMap = computeHoldings(transactions);
const tickers = Array.from(holdingsMap.keys());

// Parallel quote fetch (getCachedQuote never throws)
const quotes = await Promise.all(tickers.map(ticker => getCachedQuote(ticker)));
const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

// Build display data (serialize Decimal to string BEFORE passing to Client Components)
const holdingsDisplay = Array.from(holdingsMap.values()).map(h => {
  const quote = quoteMap.get(h.ticker);
  const currentPrice = quote?.price ?? null;
  const unrealizedPnl = currentPrice !== null
    ? h.avgCost.isZero()
      ? null
      : new Prisma.Decimal(currentPrice).minus(h.avgCost).times(h.quantity)
    : null;

  return {
    ticker: h.ticker,
    quantity: h.quantity.toFixed(6),         // string for RSC boundary
    avgCost: h.avgCost.toFixed(4),           // string for RSC boundary
    totalCost: h.totalCost.toFixed(2),       // string
    currentPrice: currentPrice?.toString() ?? null,
    unrealizedPnl: unrealizedPnl?.toFixed(2) ?? null,
    unrealizedPnlPct: (unrealizedPnl && !h.avgCost.isZero())
      ? unrealizedPnl.dividedBy(h.totalCost).times(100).toFixed(2)
      : null,
    currency: quote?.currency ?? 'N/A',
  };
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Store derived holdings (currentQty, avgCost) as mutable columns | Append-only transaction log + on-demand replay | Pre-established in this project | Correctness: no sync bugs, single source of truth |
| FIFO/LIFO with per-lot tracking | WACB (average cost) | Out of scope per REQUIREMENTS.md | Simpler; no tax-lot complexity |
| Fetch stock prices inline during computation | Fetch quotes after holdings computed, then merge | Performance | Parallel quote fetches; pure computation stays pure |
| `NextResponse.json()` for all responses | `new Response(JSON.stringify(...))` for routes with Decimal/BigInt | Phase 2 discovery | Prevents silent data loss |

**Deprecated/outdated:**
- React Server Actions for data reads: State.md pattern [01-06] established "Server Components query Prisma directly" — do not add Server Actions for reads in this phase.

---

## Open Questions

1. **fxRate for non-EUR transactions**
   - What we know: The schema has `fxRate Decimal @default(1)` and `currency String` on Transaction. REQUIREMENTS.md explicitly excludes multi-currency portfolio conversion.
   - What's unclear: Should the form expose fxRate in Phase 3, or hardcode it to 1?
   - Recommendation: Hardcode `fxRate = 1` in Phase 3. The field exists in the schema for future use, but the UI should not expose it yet. The transaction's `currency` field should still be captured (for display purposes).

2. **Quantity precision for fractional shares**
   - What we know: The Transaction schema uses `Decimal` for quantity. Some brokers allow fractional shares (e.g., 0.123456 shares).
   - What's unclear: How many decimal places to store/display?
   - Recommendation: Store with full Decimal precision. Display quantity with up to 6 decimal places (`toFixed(6)`), stripping trailing zeros for display.

3. **Read access for shared-read users on transaction history**
   - What we know: A share with `accessLevel='read'` should allow viewing the transaction history (TXN-03 says "User can view the full transaction history for a depot").
   - What's unclear: Should read-shares see the full transaction history including prices paid?
   - Recommendation: Yes — read shares see full transaction history. This is consistent with `isPublic` depots showing to all users. The data is financial data for trusted users per the invite-only model.

---

## Sources

### Primary (HIGH confidence)
- `/prisma/schema.prisma` — Transaction model field definitions; currency/fxRate fields confirmed present
- `/src/generated/prisma/internal/prismaNamespace.ts` — `Prisma.Decimal` re-exports `runtime.Decimal`; confirmed arithmetic methods available
- `/src/app/api/depots/[id]/route.ts` — Authorization pattern; Zod validation pattern; Decimal serialization requirement
- `/src/lib/stock/service.ts` — `getCachedQuote` API; returns `StockQuote | null`; never throws
- `/src/lib/stock/cache.ts` — `writePriceCache` pattern; FK upsert before child record
- STATE.md accumulated decisions — all architecture decisions that constrain this phase
- REQUIREMENTS.md — FIFO/LIFO out of scope; multi-currency conversion out of scope

### Secondary (MEDIUM confidence)
- WebSearch: WACB algorithm — verified by multiple sources (Alpaca docs, Charles Schwab, Investopedia); SELL reduces quantity only, avgCost unchanged; BUY recalculates weighted average
- WebSearch: Prisma Decimal arithmetic — confirmed must use `.plus()/.minus()/.times()/.dividedBy()` not native operators (multiple Prisma GitHub discussions)
- WebSearch: `z.coerce.number()` for form number inputs — confirmed Zod v4 approach; empty string → 0 edge case documented

### Tertiary (LOW confidence)
- WebSearch: `z.string().toUpperCase()` removed in Zod v4 — single source; recommend verifying with Zod v4 docs before using `.transform()` alternative

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already installed and verified in codebase
- WACB algorithm: HIGH — mathematically deterministic; verified against multiple finance sources
- Prisma Decimal arithmetic: HIGH — confirmed from generated Prisma type files in this project
- Architecture patterns: HIGH — follows established project patterns from STATE.md
- Pitfalls: HIGH — Decimal serialization and FK constraint issues are verified from Phase 2 experience; timezone and negative-sell are standard concerns

**Research date:** 2026-02-23
**Valid until:** 2026-05-23 (stable domain — 90 days; Zod/Prisma API unlikely to change)
