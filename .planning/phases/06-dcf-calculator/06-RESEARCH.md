# Phase 6: DCF Calculator - Research

**Researched:** 2026-02-26
**Domain:** Financial modeling UI, RSC data loading, Prisma schema migration, client-side form state with auto-save
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Entry point & layout**
- Dedicated page at `/dcf/[ticker]` — full page, bookmarkable URL
- Accessible via direct URL for any ticker (not restricted to holdings or watchlist)
- Holdings rows AND watchlist entries both get a contextual DCF button/link
- Two-column layout: inputs panel on the left, live-updating results panel on the right

**Input fields & model shape**
- Three-growth-rate model: near-term rate + mid-term rate + terminal growth rate
- Two explicit year-count inputs: Stage 1 years and Stage 2 years (then terminal runs forever)
- Base FCF is visible and editable — critical for the "Data unavailable — enter manually" fallback
- All inputs are number fields only (no sliders) — value investors prefer exact numbers

**Dual display (API defaults vs Your inputs)**
- Results panel shows two columns side by side: "API Defaults" | "Your Inputs"
- When no overrides exist: both columns show the same value, "Your Inputs" column is grayed out with "No overrides yet"
- Each column shows: intrinsic value per share, margin of safety % and $ amount, upside/downside to current price
- When FCF data is unavailable: banner reads "Data unavailable — enter FCF manually"; FCF input is highlighted; results compute once FCF is entered by user

**Save & reset behavior**
- Auto-save on change with debounce — no explicit save button
- Subtle "Saved" status indicator near the inputs, fades after a moment
- "Reset to API data" button located in the inputs panel (near top or bottom)
- Reset is instant, no confirmation dialog

### Claude's Discretion
- Exact debounce duration for auto-save
- Precise placement of "Reset to API data" button (top vs bottom of inputs panel)
- Default values for Stage 1 / Stage 2 years when no API data exists
- Loading skeleton and transition animations
- Error handling for failed save requests

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DCF-01 | User can open a DCF calculator for any stock, pre-populated with fundamentals data from the cache | RSC page at `/dcf/[ticker]` reads `FundamentalsCache` + `DcfOverride`; passes serialized defaults to client component |
| DCF-02 | User can adjust DCF inputs (growth rates, discount rate, projection years) and save overrides per (user, ticker) | Client component with controlled inputs + debounced PUT to `/api/dcf/[ticker]`; `DcfOverride` table (with schema migration) persists overrides |
| DCF-03 | User can see intrinsic value and margin of safety, with "From API vs Your value" dual display | Pure-TS `computeDcf()` function called in-browser on every input change; dual-column results panel re-renders synchronously |
</phase_requirements>

---

## Summary

Phase 6 introduces a dedicated DCF calculator page at `/dcf/[ticker]`. The page follows the existing RSC-then-client-component pattern: the RSC layer fetches `FundamentalsCache` and `DcfOverride` from the DB (no live API calls at render time), serializes Decimal/BigInt fields to strings/numbers, and passes them as props to a `"use client"` calculator component. The client component owns all input state, computes intrinsic value synchronously on every change, and debounces saves to a `PUT /api/dcf/[ticker]` endpoint.

The `DcfOverride` table already exists in the schema but is **missing fields** required by the three-stage model: `terminalGrowthRate`, `stage1Years`, `stage2Years`, and an editable `baseFcf` override. A Prisma migration is required before any implementation begins. No new npm packages are needed — the DCF math is pure arithmetic expressible in TypeScript, and all UI components (Card, Input, Button, Skeleton, Badge) are already installed via shadcn.

The most critical design constraint is the "Data unavailable — enter FCF manually" state. `FundamentalsCache.freeCashFlow` is `BigInt?` and will be null for many non-US tickers. The calculator must detect this on load and highlight the FCF input rather than computing a misleading $0 intrinsic value. The RSC page should pass `apiDefaults.fcf: null` when the cache row is absent, and the client component treats `fcf === null` as the trigger for the unavailability banner.

**Primary recommendation:** Migrate schema first, then build RSC page → client component → API routes → entry-point links in this order. The DCF math is a pure function — write and unit-test it in isolation before wiring it to the UI.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js App Router (RSC) | 16.1.6 (project) | Page data loading at render time | Established pattern in every existing page |
| Prisma | 7.4.1 (project) | DB read/write for `DcfOverride` + `FundamentalsCache` | Project ORM; all other DB access uses it |
| React (useState, useRef, useEffect) | 19.2.3 (project) | Client-side input state, debounce timer, save status | Used throughout existing client components |
| shadcn/ui (Card, Input, Button, Badge, Skeleton) | Already installed | UI primitives | Already used in holdings-table, watchlist-table |
| Zod v4 | ^4.3.6 (project) | API request body validation | Used in all existing POST/PUT routes |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^0.575.0 (project) | DCF icon in entry-point links | Consistent with existing icon usage |
| date-fns | ^4.1.0 (project) | None needed for this phase | N/A |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Plain TypeScript DCF math | A financial library (e.g., financejs) | No library needed; DCF formula is ~20 lines of pure arithmetic |
| useRef-based debounce | usehooks-ts / lodash debounce | Project already uses inline useRef pattern; no extra dependency |
| Controlled inputs | react-hook-form | RHF adds complexity for a single-form calculator; plain useState is simpler and consistent with watchlist-client.tsx pattern |

**Installation:** No new packages required.

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── app/(app)/dcf/[ticker]/
│   └── page.tsx                     # RSC: loads FundamentalsCache + DcfOverride, passes to client
├── components/
│   ├── dcf-calculator.tsx           # "use client" — inputs panel + results panel
│   └── dcf-results-panel.tsx        # Optional: extract results display if component grows large
├── lib/
│   └── dcf.ts                       # Pure TS: computeDcf(), deriveApiDefaults(), DcfInputs type
├── lib/__tests__/
│   └── dcf.test.ts                  # Vitest unit tests for computeDcf()
└── app/api/dcf/[ticker]/
    └── route.ts                     # GET (load override) + PUT (upsert) + DELETE (reset)
```

### Pattern 1: RSC Page → Client Component (established project pattern)

**What:** RSC page handles all async DB reads at render time. Serializes Decimal/BigInt to plain numbers/strings before the RSC boundary. Client component receives fully-typed, primitive-only props.

**When to use:** Any page needing initial data from DB. This is the pattern used by `watchlist/page.tsx`, `depots/[id]/page.tsx`.

**Example (adapted from depot page pattern):**
```typescript
// src/app/(app)/dcf/[ticker]/page.tsx
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedFundamentals } from "@/lib/stock/service";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DcfCalculator } from "@/components/dcf-calculator";

export default async function DcfPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const upperTicker = ticker.toUpperCase();

  // Read cached fundamentals (SWR — never blocks on live API)
  // Read user's saved overrides (null if none exist)
  const [fundamentalsRow, overrideRow] = await Promise.all([
    prisma.fundamentalsCache.findUnique({ where: { ticker: upperTicker } }),
    prisma.dcfOverride.findUnique({
      where: { userId_ticker: { userId: session.user.id, ticker: upperTicker } },
    }),
  ]);

  // Serialize BigInt/Decimal to number|null — cannot cross RSC boundary
  const apiDefaults = {
    fcf: fundamentalsRow?.freeCashFlow != null
      ? Number(fundamentalsRow.freeCashFlow)   // BigInt -> number
      : null,
    sharesOutstanding: fundamentalsRow?.sharesOutstanding != null
      ? Number(fundamentalsRow.sharesOutstanding)
      : null,
    eps: fundamentalsRow?.eps?.toNumber() ?? null,
  };

  const savedOverride = overrideRow ? {
    baseFcf: overrideRow.baseFcf?.toNumber() ?? null,
    growthRate1: overrideRow.growthRate1?.toNumber() ?? null,
    growthRate2: overrideRow.growthRate2?.toNumber() ?? null,
    terminalGrowthRate: overrideRow.terminalGrowthRate?.toNumber() ?? null,
    discountRate: overrideRow.discountRate?.toNumber() ?? null,
    stage1Years: overrideRow.stage1Years ?? null,
    stage2Years: overrideRow.stage2Years ?? null,
  } : null;

  // Current market price for margin of safety calculation
  const priceRow = await prisma.priceCache.findFirst({
    where: { ticker: upperTicker },
    orderBy: { date: "desc" },
    select: { close: true, currency: true },
  });
  const currentPrice = priceRow?.close?.toNumber() ?? null;
  const currency = priceRow?.currency ?? null;

  return (
    <div className="p-4 md:p-6">
      <DcfCalculator
        ticker={upperTicker}
        apiDefaults={apiDefaults}
        savedOverride={savedOverride}
        currentPrice={currentPrice}
        currency={currency}
      />
    </div>
  );
}
```

### Pattern 2: Pure DCF Computation Function

**What:** All DCF math lives in `src/lib/dcf.ts` as a pure function with no side effects. No UI dependencies, fully unit-testable.

**When to use:** Called in `DcfCalculator` client component on every input change (synchronous — no async needed).

**Three-stage DCF formula:**
```typescript
// src/lib/dcf.ts

export interface DcfInputs {
  baseFcf: number;           // Free cash flow (year 0 base)
  growthRate1: number;       // Stage 1 near-term annual growth (as decimal, e.g. 0.15)
  growthRate2: number;       // Stage 2 mid-term annual growth (as decimal)
  terminalGrowthRate: number; // Terminal / perpetuity growth (as decimal, e.g. 0.03)
  discountRate: number;      // WACC / required return (as decimal, e.g. 0.10)
  stage1Years: number;       // Number of years in Stage 1
  stage2Years: number;       // Number of years in Stage 2
  sharesOutstanding: number; // For per-share calculation
}

export interface DcfResult {
  intrinsicValueTotal: number;    // Total PV of all FCF streams
  intrinsicValuePerShare: number; // intrinsicValueTotal / sharesOutstanding
  terminalValue: number;          // Gordon Growth Model terminal value (undiscounted)
}

export function computeDcf(inputs: DcfInputs): DcfResult {
  const { baseFcf, growthRate1, growthRate2, terminalGrowthRate, discountRate, stage1Years, stage2Years, sharesOutstanding } = inputs;

  let pv = 0;
  let fcf = baseFcf;
  let year = 0;

  // Stage 1: near-term growth
  for (let i = 1; i <= stage1Years; i++) {
    fcf *= (1 + growthRate1);
    year++;
    pv += fcf / Math.pow(1 + discountRate, year);
  }

  // Stage 2: mid-term growth (FCF continues from end of Stage 1)
  for (let i = 1; i <= stage2Years; i++) {
    fcf *= (1 + growthRate2);
    year++;
    pv += fcf / Math.pow(1 + discountRate, year);
  }

  // Terminal value: Gordon Growth Model applied at end of Stage 2
  // TV = FCF_next / (discountRate - terminalGrowthRate)
  // Discounted back to present at year = stage1Years + stage2Years
  const terminalValue = (fcf * (1 + terminalGrowthRate)) / (discountRate - terminalGrowthRate);
  const pvTerminal = terminalValue / Math.pow(1 + discountRate, year);

  const intrinsicValueTotal = pv + pvTerminal;
  const intrinsicValuePerShare = sharesOutstanding > 0
    ? intrinsicValueTotal / sharesOutstanding
    : 0;

  return { intrinsicValueTotal, intrinsicValuePerShare, terminalValue };
}

export function computeMarginOfSafety(intrinsicValue: number, marketPrice: number): {
  marginPct: number;   // positive = undervalued, negative = overvalued
  marginDollar: number;
} {
  const marginDollar = intrinsicValue - marketPrice;
  const marginPct = marketPrice > 0 ? (marginDollar / marketPrice) * 100 : 0;
  return { marginPct, marginDollar };
}
```

### Pattern 3: Auto-Save with useRef Debounce (established project pattern)

**What:** `useRef`-based debounce — same pattern as `ticker-search-input.tsx` and `depot-share-manager.tsx`. No extra library needed.

**When to use:** Any client component that needs debounced API calls on input change.

```typescript
// src/components/dcf-calculator.tsx (excerpt)
"use client";

const DEBOUNCE_MS = 800; // Claude's discretion: 800ms balances responsiveness vs request frequency

const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

function handleInputChange(field: keyof DcfInputs, value: number) {
  // Update local state immediately (live-updating results)
  setInputs(prev => ({ ...prev, [field]: value }));

  // Debounce the save
  if (debounceRef.current) clearTimeout(debounceRef.current);
  setSaveStatus("saving");
  debounceRef.current = setTimeout(async () => {
    try {
      const res = await fetch(`/api/dcf/${ticker}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...inputs, [field]: value }),
      });
      setSaveStatus(res.ok ? "saved" : "error");
      if (res.ok) setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("error");
    }
  }, DEBOUNCE_MS);
}
```

### Pattern 4: API Route — Upsert Override

**What:** `PUT /api/dcf/[ticker]` validates body with Zod, upserts `DcfOverride` row.

```typescript
// src/app/api/dcf/[ticker]/route.ts
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest } from "next/server";
import { z } from "zod";

const OverrideSchema = z.object({
  baseFcf: z.number().nullable().optional(),
  growthRate1: z.number().min(-1).max(10).nullable().optional(),
  growthRate2: z.number().min(-1).max(10).nullable().optional(),
  terminalGrowthRate: z.number().min(-1).max(1).nullable().optional(),
  discountRate: z.number().min(0).max(2).nullable().optional(),
  stage1Years: z.number().int().min(1).max(20).nullable().optional(),
  stage2Years: z.number().int().min(1).max(20).nullable().optional(),
});

export async function PUT(request: NextRequest, { params }: { params: Promise<{ ticker: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  const { ticker } = await params;
  const body = await request.json().catch(() => null);
  const result = OverrideSchema.safeParse(body);
  if (!result.success) return new Response(JSON.stringify({ error: "Validation failed" }), { status: 400 });

  await prisma.dcfOverride.upsert({
    where: { userId_ticker: { userId: session.user.id, ticker: ticker.toUpperCase() } },
    create: { userId: session.user.id, ticker: ticker.toUpperCase(), ...result.data },
    update: result.data,
  });

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ ticker: string }> }) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  const { ticker } = await params;
  await prisma.dcfOverride.deleteMany({
    where: { userId: session.user.id, ticker: ticker.toUpperCase() },
  });

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}
```

### Anti-Patterns to Avoid

- **Calling `getCachedFundamentals()` at DCF page render time**: This triggers live API fetch if fundamentals are stale. Use `prisma.fundamentalsCache.findUnique()` directly — the cache is authoritative for DCF input defaults. The SWR background refresh pattern handles staleness separately.
- **Passing Decimal or BigInt objects across RSC boundary**: All Decimal fields must `.toNumber()` or `.toFixed()`, BigInt fields must `Number(bigInt)`. Do this in the RSC page, never in the client component.
- **Computing DCF in the API route**: DCF math is pure and has no DB dependency — it belongs in `lib/dcf.ts` called client-side, not server-side. Server-side computation would require an extra round-trip to see results.
- **Showing $0 intrinsic value when FCF is null**: When `apiDefaults.fcf === null` and no user override for baseFcf, do NOT compute with FCF = 0. Show the "Data unavailable — enter FCF manually" state instead.
- **Using `discountRate - terminalGrowthRate` when they are equal or inverted**: Guard against `discountRate <= terminalGrowthRate` to avoid division by zero or negative terminal values. Return a special `{ error: "invalid_rates" }` and show a UI warning.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Input validation on API routes | Custom validation logic | Zod v4 (already installed) | Type-safe, consistent with all other routes |
| UI primitives | Custom styled inputs/cards | shadcn Card, Input, Button, Badge, Skeleton | Already installed, consistent design system |
| Debounce utility | Custom hook | Inline `useRef` pattern | Consistent with existing `ticker-search-input.tsx` and `depot-share-manager.tsx` |

**Key insight:** The DCF formula itself is genuinely simple arithmetic — no financial library is warranted. The complexity is in the UX (dual display, null FCF state, auto-save) not the math.

---

## Common Pitfalls

### Pitfall 1: DcfOverride Schema Missing Three-Stage Fields

**What goes wrong:** The existing `DcfOverride` model has `growthRate1`, `growthRate2`, `discountRate`, `projectionYears`, `notes`. It lacks `terminalGrowthRate`, `stage1Years`, `stage2Years`, and `baseFcf`. Attempting to use the existing schema causes TypeScript errors and silent data loss.

**Why it happens:** The schema was scaffolded before the three-stage model was decided.

**How to avoid:** Run schema migration as the **first task** before writing any application code. Add all missing fields as `Decimal?` / `Int?` and rename/keep `projectionYears` for backward compatibility or drop it (it has no data yet).

**Fields to add to `DcfOverride`:**
```prisma
model DcfOverride {
  id                 String   @id @default(cuid())
  userId             String
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  ticker             String
  baseFcf            Decimal? // User-editable FCF override (critical for null FCF state)
  growthRate1        Decimal? // Stage 1 annual growth rate (as decimal, e.g. 0.15)
  growthRate2        Decimal? // Stage 2 annual growth rate
  terminalGrowthRate Decimal? // Terminal/perpetuity growth rate (NEW)
  discountRate       Decimal? // WACC / required return
  stage1Years        Int?     // Number of Stage 1 years (NEW; replaces projectionYears)
  stage2Years        Int?     // Number of Stage 2 years (NEW)
  notes              String?
  updatedAt          DateTime @updatedAt

  @@unique([userId, ticker])
}
```

**Warning signs:** TypeScript errors referencing `terminalGrowthRate`, `stage1Years`, `stage2Years`, or `baseFcf` on `DcfOverride`.

### Pitfall 2: `discountRate <= terminalGrowthRate` Causing Division by Zero

**What goes wrong:** In the Gordon Growth Model terminal value formula, `TV = FCF / (discountRate - terminalGrowthRate)`. If these values are equal or inverted (e.g., user enters terminalGrowthRate = 0.12 and discountRate = 0.10), the formula returns Infinity or a negative nonsensical value.

**Why it happens:** User-editable inputs with no enforced relationship between rates.

**How to avoid:** In `computeDcf()`, guard:
```typescript
if (discountRate <= terminalGrowthRate) {
  return { error: "Discount rate must exceed terminal growth rate" };
}
```
Show an inline validation message in the results panel (not a toast — it's a structural constraint users need to see persistently).

### Pitfall 3: BigInt / Decimal RSC Boundary Errors

**What goes wrong:** `FundamentalsCache.freeCashFlow` and `sharesOutstanding` are `BigInt?`. If passed as props to a client component, Next.js serialization throws `TypeError: Do not know how to serialize a BigInt`.

**Why it happens:** Well-documented project constraint (Decision [02-03]).

**How to avoid:** In the RSC page, always convert:
```typescript
const fcf = fundamentalsRow?.freeCashFlow != null
  ? Number(fundamentalsRow.freeCashFlow)  // BigInt -> number
  : null;
```
Established pattern — see depot page for the same treatment of `BigInt` fields.

### Pitfall 4: FCF from FundamentalsCache May Be Negative

**What goes wrong:** `freeCashFlow` can be legitimately negative (e.g., high-growth companies reinvesting heavily). A negative FCF as `baseFcf` in the DCF model produces a negative intrinsic value. This is mathematically valid but confusing if not surfaced.

**Why it happens:** Yahoo Finance reports trailing twelve months FCF which can be negative.

**How to avoid:** Display the raw FCF value prominently in the inputs panel so the user sees it and can override it. Do not silently treat negative FCF as null — let the math run (negative intrinsic value is informative). Add a subtle "FCF is negative — results may not be meaningful" note in the results panel when `baseFcf < 0`.

### Pitfall 5: Auto-Save Race Condition on Rapid Input Changes

**What goes wrong:** User tabs rapidly through fields, multiple debounced saves fire in sequence. Later PUT requests resolve before earlier ones, causing stale data to win.

**Why it happens:** Debounce reduces frequency but does not eliminate concurrent inflight requests.

**How to avoid:** The debounce timer is reset on every change, so only the final state fires. Since the timer is always cleared before setting a new one, at most one request is in-flight at any time for a given field sequence. This is the same pattern as `ticker-search-input.tsx` and is safe for this use case.

---

## Code Examples

### Computing Margin of Safety

```typescript
// src/lib/dcf.ts
export function computeMarginOfSafety(
  intrinsicValue: number,
  marketPrice: number
): { marginPct: number; marginDollar: number } {
  const marginDollar = intrinsicValue - marketPrice;
  const marginPct = marketPrice > 0 ? (marginDollar / marketPrice) * 100 : 0;
  return { marginPct, marginDollar };
}
```

### Deriving API Default Inputs from FundamentalsCache

```typescript
// src/lib/dcf.ts
export const DCF_DEFAULTS = {
  growthRate1: 0.10,       // 10% near-term (conservative)
  growthRate2: 0.07,       // 7% mid-term
  terminalGrowthRate: 0.03, // 3% perpetual (historical GDP growth)
  discountRate: 0.10,       // 10% WACC (Buffett's standard)
  stage1Years: 5,
  stage2Years: 5,
};

export function deriveApiDefaults(fundamentals: {
  freeCashFlow: number | null;
  sharesOutstanding: number | null;
}): Partial<DcfInputs> {
  return {
    baseFcf: fundamentals.freeCashFlow,
    sharesOutstanding: fundamentals.sharesOutstanding ?? 1,
    ...DCF_DEFAULTS,
  };
}
```

### Dual Display Column Logic

```typescript
// In DcfCalculator client component
// "API Defaults" column always uses apiInputs (derived from cache, never user-modified)
// "Your Inputs" column uses currentInputs (starts as apiInputs, updated on user change)

const apiResult = apiInputs.baseFcf !== null && apiInputs.sharesOutstanding
  ? computeDcf(apiInputs as DcfInputs)
  : null;

const hasOverrides = JSON.stringify(currentInputs) !== JSON.stringify(apiInputs);
const userResult = currentInputs.baseFcf !== null
  ? computeDcf(currentInputs as DcfInputs)
  : null;
```

### FCF Unavailability State

```typescript
// In DcfCalculator client component
const fcfUnavailable = apiDefaults.fcf === null && inputs.baseFcf === null;

{fcfUnavailable && (
  <div className="rounded-md border border-yellow-500/50 bg-yellow-500/10 p-3 text-sm text-yellow-700 dark:text-yellow-400">
    Data unavailable — enter FCF manually to compute intrinsic value
  </div>
)}
```

### Entry-Point DCF Link (Holdings Table)

```typescript
// In holdings-table.tsx — add a DCF link column or action per row
import Link from "next/link";
import { TrendingUp } from "lucide-react";

// In TableRow per holding:
<TableCell>
  <Button asChild variant="ghost" size="sm" className="h-7 px-2">
    <Link href={`/dcf/${row.ticker}`}>
      <TrendingUp className="h-3 w-3 mr-1" />
      DCF
    </Link>
  </Button>
</TableCell>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single-stage DCF (one growth rate + terminal) | Three-stage DCF (near-term / mid-term / terminal) | Decided in CONTEXT.md | Requires more schema fields; more expressive model |
| Server-side DCF computation | Client-side pure function computation | Architecture decision | Live updates without round-trips; testable in isolation |

---

## Open Questions

1. **`projectionYears` field in existing `DcfOverride` schema**
   - What we know: The existing schema has `projectionYears Int?` which is ambiguous (total years? Stage 1 years?)
   - What's unclear: Is there any existing data in `dcfOverride` table that would be lost by removing it?
   - Recommendation: Check `SELECT COUNT(*) FROM DcfOverride` in dev.db before migration. Almost certainly zero rows (feature never shipped). If zero, drop `projectionYears` and add `stage1Years` + `stage2Years`.

2. **Entry-point link placement in HoldingsTable**
   - What we know: HoldingsTable already has 11 columns including 5 KPI columns; adding a DCF column is possible but adds width
   - What's unclear: Whether a DCF link column or a ticker-cell link (clicking ticker navigates to `/dcf/[ticker]`) is better UX
   - Recommendation: Claude's discretion — a small DCF button/icon in the ticker cell or an action column avoids adding a full new column. The watchlist table has a similar pattern with the remove button column.

3. **`sharesOutstanding` precision**
   - What we know: `FundamentalsCache.sharesOutstanding` is `BigInt?` — could be very large (billions of shares for large-cap stocks), could be null for some tickers
   - What's unclear: Yahoo Finance reports shares outstanding in actual count (not millions) — need to verify at implementation time
   - Recommendation: Log the raw value when loading the DCF page in dev to confirm scale. The per-share intrinsic value depends entirely on this being the right unit.

---

## Validation Architecture

> `workflow.nyquist_validation` is not present in `.planning/config.json` — skipping this section.

---

## Sources

### Primary (HIGH confidence)
- Project codebase — `/home/martin/prsnl_wlth/prisma/schema.prisma` — DcfOverride model fields confirmed
- Project codebase — `/home/martin/prsnl_wlth/src/lib/stock/provider.ts` — StockFundamentals interface (freeCashFlow: bigint | null)
- Project codebase — `/home/martin/prsnl_wlth/src/app/(app)/watchlist/page.tsx` — RSC data loading pattern
- Project codebase — `/home/martin/prsnl_wlth/src/components/ticker-search-input.tsx` — useRef debounce pattern
- Project codebase — `/home/martin/prsnl_wlth/src/app/api/watchlist/entries/route.ts` — API route structure with Zod v4
- Project codebase — `/home/martin/prsnl_wlth/src/app/api/stocks/[ticker]/route.ts` — BigInt serialization pattern

### Secondary (MEDIUM confidence)
- DCF three-stage model formula — standard financial modeling practice, Gordon Growth Model for terminal value is industry-standard

### Tertiary (LOW confidence)
- Yahoo Finance sharesOutstanding unit (actual count vs millions) — requires empirical verification at implementation time

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — uses only existing project dependencies, confirmed from package.json
- Architecture: HIGH — directly mirrors established RSC + client component patterns from phases 4 and 5
- DCF math: HIGH — Gordon Growth Model is well-established; formula is textbook-grade arithmetic
- Schema migration: HIGH — fields clearly identified from CONTEXT.md requirements vs existing schema
- Pitfalls: HIGH — most derived from project decisions already documented in STATE.md and existing code

**Research date:** 2026-02-26
**Valid until:** 2026-03-28 (stable stack; no fast-moving dependencies)
