# Phase 6: DCF Calculator - Research (Deep Dive)

**Researched:** 2026-02-26 (initial) → 2026-02-26 (deep dive — all claims verified against codebase)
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
| DCF-01 | User can open a DCF calculator for any stock, pre-populated with fundamentals data from the cache | RSC page at `/dcf/[ticker]` reads `FundamentalsCache` + `DcfOverride` via direct Prisma queries; passes serialized BigInt/Decimal fields as number\|null to client component |
| DCF-02 | User can adjust DCF inputs (growth rates, discount rate, projection years) and save overrides per (user, ticker) | Client component with controlled inputs + debounced PUT to `/api/dcf/[ticker]`; `DcfOverride` table requires schema migration to add missing three-stage fields before any code |
| DCF-03 | User can see intrinsic value and margin of safety, with "From API vs Your value" dual display | Pure-TS `computeDcf()` function called in-browser on every input change; dual-column results panel re-renders synchronously; guard against `discountRate <= terminalGrowthRate` division by zero |
</phase_requirements>

---

## Summary

Phase 6 introduces a dedicated DCF calculator page at `/dcf/[ticker]`. The architecture mirrors the established RSC-then-client-component pattern used in every existing page: the RSC layer fetches `FundamentalsCache` and `DcfOverride` from the DB via direct Prisma queries (no live API calls at render time), serializes Decimal/BigInt fields to plain numbers/strings, and passes them as primitive-only props to a `"use client"` calculator component. The client component owns all input state, computes intrinsic value synchronously on every change, and debounces saves to a `PUT /api/dcf/[ticker]` endpoint.

**Critical pre-flight:** The existing `DcfOverride` model is missing four fields required by the three-stage model: `terminalGrowthRate`, `stage1Years`, `stage2Years`, and `baseFcf`. A Prisma migration must run as the **first task** before any application code. Verified against `schema.prisma`: existing fields are `growthRate1 Decimal?`, `growthRate2 Decimal?`, `discountRate Decimal?`, `projectionYears Int?`, `notes String?`. The `projectionYears` field conflicts with the two-stage year model and should be replaced. The dev.db is currently empty (0 bytes / never seeded) — confirmed safe to drop `projectionYears` with no data loss.

**Yahoo Finance data units (verified from source):** `freeCashFlow` and `sharesOutstanding` come from Yahoo's `financialData` and `defaultKeyStatistics` modules respectively, passed through `BigInt(Math.round(value))` in `yahoo-provider.ts`. Yahoo reports these in actual dollar amounts and actual share counts (not millions). For AAPL, `sharesOutstanding` would be ~15,500,000,000 (15.5B shares). Division of `freeCashFlow / sharesOutstanding` gives per-share FCF denominated in the stock's native currency — the correct unit for intrinsic value per share.

**Primary recommendation:** Migrate schema first → write and unit-test `computeDcf()` in `lib/dcf.ts` → build RSC page → build client component → build API routes → add entry-point links. DCF math is a pure function; write and verify it independently before wiring to UI.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js App Router (RSC) | 16.1.6 (confirmed in package.json) | Page data loading at render time | Every existing page uses this; `params: Promise<{ ticker: string }>` pattern required |
| Prisma | ^7.4.1 (confirmed in package.json) | DB read/write for `DcfOverride` + `FundamentalsCache` | Project ORM; all DB access uses it; `prisma.dcfOverride.upsert()` is the save pattern |
| React (useState, useRef, useEffect) | 19.2.3 (confirmed in package.json) | Client-side input state, debounce timer, save status | Used throughout; `useRef<ReturnType<typeof setTimeout> \| null>` is the established debounce type |
| shadcn/ui (Card, Input, Button, Badge, Skeleton) | Already installed (confirmed in `/src/components/ui/`) | UI primitives | Card, Input, Button, Badge, Skeleton, Table all present; no new installs needed |
| Zod v4 | ^4.3.6 (confirmed in package.json) | API request body validation | Used in all routes; Zod v4 gotcha: use `.transform()` not `.toUpperCase()` (dropped in v4) |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| lucide-react | ^0.575.0 (confirmed) | Icon for DCF entry-point links | `TrendingUp` or `Calculator` icon from existing set |
| `formatKpi` utility | `src/lib/format-kpi.ts` (exists) | Format numeric strings → display, N/A for null | Already used in HoldingsTable + WatchlistTable; DCF results panel should use it |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Plain TypeScript DCF math | financejs or other financial library | No library needed; DCF formula is ~25 lines of pure arithmetic; library adds dependency for no gain |
| `useRef`-based debounce (inline) | `usehooks-ts` / `lodash.debounce` | Project already uses inline `useRef` in `ticker-search-input.tsx` and `depot-share-manager.tsx` — consistent, no new dependency |
| Controlled `<input type="number">` via `useState` | `react-hook-form` | `react-hook-form` IS installed (`@hookform/resolvers ^5.2.2`) but the DCF calculator is a single-form live-updating calculator — `useState` is simpler and mirrors how existing UI patterns work. RHF shines for multi-step or validation-heavy forms, not live-compute panels |

**Installation:** No new packages required.

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── app/(app)/dcf/[ticker]/
│   └── page.tsx                     # RSC: loads FundamentalsCache + DcfOverride, passes to DcfCalculator
├── components/
│   └── dcf-calculator.tsx           # "use client" — inputs panel left + results panel right
├── lib/
│   └── dcf.ts                       # Pure TS: computeDcf(), computeMarginOfSafety(), DCF_DEFAULTS, DcfInputs type
├── lib/__tests__/
│   └── dcf.test.ts                  # Vitest unit tests for computeDcf() (mirrors holdings.test.ts pattern)
└── app/api/dcf/[ticker]/
    └── route.ts                     # PUT (upsert override) + DELETE (reset to API defaults)
```

**Note on test location:** Existing tests live in `src/lib/__tests__/` (format-kpi.test.ts, holdings.test.ts). The vitest config includes `src/**/*.test.ts` — `src/lib/__tests__/dcf.test.ts` matches and will be auto-discovered.

**Note on navigation:** The DCF page lives at `/dcf/[ticker]` inside the `(app)` route group — the AppShell sidebar (3 items: Dashboard, Depots, Watchlist) will surround it. No nav item needed; it's accessed via links from holdings/watchlist rows.

### Pattern 1: RSC Page → Client Component (established project pattern)

**What:** RSC page handles all async DB reads at render time. Serializes Decimal/BigInt to plain numbers/strings before the RSC boundary. Client component receives fully-typed, primitive-only props.

**Verified from:** `src/app/(app)/watchlist/page.tsx` (fundamentals batch read) and `src/app/(app)/depots/[id]/page.tsx` (BigInt/Decimal serialization with `.toNumber()` and `.toFixed()`).

**Critical implementation note — `params` must be awaited:**
Next.js 16 makes `params` a Promise. Every existing page follows this pattern:
```typescript
export default async function DcfPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker } = await params;
```

**Exact RSC page pattern for DCF:**
```typescript
// src/app/(app)/dcf/[ticker]/page.tsx
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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

  // Direct Prisma reads — never getCachedFundamentals() which would trigger live API
  const [fundamentalsRow, overrideRow] = await Promise.all([
    prisma.fundamentalsCache.findUnique({ where: { ticker: upperTicker } }),
    prisma.dcfOverride.findUnique({
      where: { userId_ticker: { userId: session.user.id, ticker: upperTicker } },
    }),
  ]);

  // Current price for margin of safety — PriceCache.close maps to StockQuote.price
  const priceRow = await prisma.priceCache.findFirst({
    where: { ticker: upperTicker },
    orderBy: { date: "desc" },
    select: { close: true, currency: true },
  });

  // Serialize BigInt → number (FundamentalsCache.freeCashFlow: BigInt?, sharesOutstanding: BigInt?)
  // Never pass Decimal or BigInt objects across RSC boundary — Decision [02-03]
  const apiDefaults = {
    fcf: fundamentalsRow?.freeCashFlow != null
      ? Number(fundamentalsRow.freeCashFlow)   // BigInt → number (actual dollar amount)
      : null,
    sharesOutstanding: fundamentalsRow?.sharesOutstanding != null
      ? Number(fundamentalsRow.sharesOutstanding) // BigInt → number (actual share count, e.g. 15.5B for AAPL)
      : null,
  };

  // DcfOverride fields — all Decimal? so use .toNumber(); Int? fields are plain primitives
  const savedOverride = overrideRow ? {
    baseFcf: overrideRow.baseFcf?.toNumber() ?? null,
    growthRate1: overrideRow.growthRate1?.toNumber() ?? null,
    growthRate2: overrideRow.growthRate2?.toNumber() ?? null,
    terminalGrowthRate: overrideRow.terminalGrowthRate?.toNumber() ?? null,
    discountRate: overrideRow.discountRate?.toNumber() ?? null,
    stage1Years: overrideRow.stage1Years ?? null,   // Int? — already a number, no conversion needed
    stage2Years: overrideRow.stage2Years ?? null,   // Int? — already a number, no conversion needed
  } : null;

  // PriceCache.close is Decimal? — .toNumber() for RSC boundary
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

**What:** All DCF math lives in `src/lib/dcf.ts` as a pure function. No UI dependencies, fully unit-testable with Vitest (same framework as `holdings.test.ts`).

**Verified Vitest config:** `vitest.config.ts` — `include: ['src/**/*.test.ts']`, `environment: 'node'`, `globals: true`, alias `@` → `./src`. Tests in `src/lib/__tests__/dcf.test.ts` are auto-discovered.

**Three-stage DCF formula (verified as textbook Gordon Growth Model):**
```typescript
// src/lib/dcf.ts

export interface DcfInputs {
  baseFcf: number;           // Free cash flow year 0 base (from Yahoo: actual dollar amount)
  growthRate1: number;       // Stage 1 near-term annual growth (decimal, e.g. 0.15 = 15%)
  growthRate2: number;       // Stage 2 mid-term annual growth (decimal)
  terminalGrowthRate: number; // Terminal / perpetuity growth (decimal, e.g. 0.03 = 3%)
  discountRate: number;      // WACC / required return (decimal, e.g. 0.10 = 10%)
  stage1Years: number;       // Number of years in Stage 1 (positive integer)
  stage2Years: number;       // Number of years in Stage 2 (positive integer)
  sharesOutstanding: number; // For per-share calculation (actual share count)
}

export interface DcfResult {
  intrinsicValueTotal: number;    // Total PV of all FCF streams
  intrinsicValuePerShare: number; // intrinsicValueTotal / sharesOutstanding
  terminalValue: number;          // Gordon Growth Model terminal value (undiscounted)
}

export interface DcfError {
  error: string; // "invalid_rates" | "invalid_shares" | "invalid_inputs"
}

export const DCF_DEFAULTS = {
  growthRate1: 0.10,        // 10% near-term (conservative)
  growthRate2: 0.07,        // 7% mid-term
  terminalGrowthRate: 0.03, // 3% perpetual (historical GDP growth)
  discountRate: 0.10,       // 10% WACC (Buffett's standard)
  stage1Years: 5,
  stage2Years: 5,
};

export function computeDcf(inputs: DcfInputs): DcfResult | DcfError {
  const { baseFcf, growthRate1, growthRate2, terminalGrowthRate,
          discountRate, stage1Years, stage2Years, sharesOutstanding } = inputs;

  // Guard: division by zero in Gordon Growth Model terminal value
  if (discountRate <= terminalGrowthRate) {
    return { error: "invalid_rates" };
  }

  // Guard: cannot divide by zero shares
  if (sharesOutstanding <= 0) {
    return { error: "invalid_shares" };
  }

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
  const intrinsicValuePerShare = intrinsicValueTotal / sharesOutstanding;

  return { intrinsicValueTotal, intrinsicValuePerShare, terminalValue };
}

export function computeMarginOfSafety(
  intrinsicValue: number,
  marketPrice: number
): { marginPct: number; marginDollar: number } {
  const marginDollar = intrinsicValue - marketPrice;
  const marginPct = marketPrice > 0 ? (marginDollar / marketPrice) * 100 : 0;
  return { marginPct, marginDollar };
}

// Type guard for DcfResult vs DcfError
export function isDcfError(result: DcfResult | DcfError): result is DcfError {
  return 'error' in result;
}
```

### Pattern 3: Auto-Save with useRef Debounce

**What:** `useRef`-based debounce — verified in `ticker-search-input.tsx` (300ms, useEffect-driven) and `depot-share-manager.tsx` (300ms, useEffect-driven). The DCF auto-save pattern differs slightly: it fires on explicit input events, not via `useEffect`. The debounce timer is reset on every field change.

**Verified exact pattern from `depot-share-manager.tsx`:**
```typescript
const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
// In handler:
if (debounceRef.current) clearTimeout(debounceRef.current);
debounceRef.current = setTimeout(() => { /* fire */ }, 300);
```

**DCF auto-save variant (event-driven, not useEffect-driven):**
```typescript
// src/components/dcf-calculator.tsx (excerpt)
"use client";

const DEBOUNCE_MS = 800; // 800ms: balances live feel vs request frequency for financial inputs

const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

function handleInputChange(field: keyof DcfInputs, value: number) {
  // Update local state immediately (synchronous — results panel updates without waiting)
  setInputs(prev => ({ ...prev, [field]: value }));

  // Debounce the save
  if (debounceRef.current) clearTimeout(debounceRef.current);
  setSaveStatus("saving");
  debounceRef.current = setTimeout(async () => {
    try {
      const currentInputs = { ...inputs, [field]: value }; // capture latest state
      const res = await fetch(`/api/dcf/${ticker}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentInputs),
      });
      setSaveStatus(res.ok ? "saved" : "error");
      if (res.ok) setTimeout(() => setSaveStatus("idle"), 2000);
    } catch {
      setSaveStatus("error");
    }
  }, DEBOUNCE_MS);
}
```

**Stale closure caveat (CRITICAL):** The `inputs` state in the debounce callback captures the value at closure time, not at fire time. The `currentInputs` pattern above (capturing the updated value alongside the state snapshot) prevents stale closure bugs. Alternatively, use `useRef` to hold the latest inputs. This is the most common DCF auto-save bug.

### Pattern 4: API Route — PUT/DELETE (verified patterns)

**Verified from watchlist entries route:** All routes use `new Response(JSON.stringify(...), { status, headers })` — never `NextResponse.json()` for routes that might have BigInt fields (NextResponse.json silently drops BigInt — Decision [02-03]).

**DELETE uses `deleteMany`** to avoid throw-on-missing-row (Decision [Phase 05-01], verified in `src/app/api/watchlist/entries/[id]/route.ts`).

**Zod v4 gotcha** (verified from route comment in `entries/route.ts`): `.toUpperCase()` was dropped from ZodString in Zod v4. Use `.transform(s => s.toUpperCase().trim())` instead.

```typescript
// src/app/api/dcf/[ticker]/route.ts
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest } from "next/server";
import { z } from "zod";

// Zod v4: use .transform() for string mutations — .toUpperCase() dropped from ZodString
const OverrideSchema = z.object({
  baseFcf: z.number().nullable().optional(),
  growthRate1: z.number().min(-1).max(10).nullable().optional(),
  growthRate2: z.number().min(-1).max(10).nullable().optional(),
  terminalGrowthRate: z.number().min(-1).max(1).nullable().optional(),
  discountRate: z.number().min(0).max(2).nullable().optional(),
  stage1Years: z.number().int().min(1).max(20).nullable().optional(),
  stage2Years: z.number().int().min(1).max(20).nullable().optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const { ticker } = await params; // Next.js 16: params is a Promise
  const body = await request.json().catch(() => null);
  const result = OverrideSchema.safeParse(body);
  if (!result.success) {
    return new Response(
      JSON.stringify({ error: "Validation failed", details: result.error.flatten() }),
      { status: 400 }
    );
  }

  await prisma.dcfOverride.upsert({
    where: { userId_ticker: { userId: session.user.id, ticker: ticker.toUpperCase() } },
    create: { userId: session.user.id, ticker: ticker.toUpperCase(), ...result.data },
    update: result.data,
  });

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const { ticker } = await params;
  // deleteMany: no throw if not found; ownership check built-in via userId filter (Decision [Phase 05-01])
  await prisma.dcfOverride.deleteMany({
    where: { userId: session.user.id, ticker: ticker.toUpperCase() },
  });

  return new Response(null, { status: 204 });
}
```

### Pattern 5: Dual Display Column Logic

**What:** Two computed DCF results displayed side by side. "API Defaults" always uses inputs derived from `FundamentalsCache` + `DCF_DEFAULTS`. "Your Inputs" uses the current state (which may have been modified by the user).

```typescript
// In DcfCalculator client component — initial state setup
const initialApiInputs: Partial<DcfInputs> = {
  baseFcf: apiDefaults.fcf,           // null if FCF unavailable
  sharesOutstanding: apiDefaults.sharesOutstanding ?? 1,
  ...DCF_DEFAULTS,
};

// Saved override fills in any non-null fields from savedOverride
const initialUserInputs: Partial<DcfInputs> = savedOverride
  ? {
      ...initialApiInputs,
      ...(savedOverride.baseFcf != null && { baseFcf: savedOverride.baseFcf }),
      ...(savedOverride.growthRate1 != null && { growthRate1: savedOverride.growthRate1 }),
      // etc.
    }
  : initialApiInputs;

// Compute for display
const apiResult = initialApiInputs.baseFcf !== null && (initialApiInputs.sharesOutstanding ?? 0) > 0
  ? computeDcf(initialApiInputs as DcfInputs)
  : null;

const userResult = inputs.baseFcf !== null && (inputs.sharesOutstanding ?? 0) > 0
  ? computeDcf(inputs as DcfInputs)
  : null;

const hasUserOverrides = savedOverride !== null;
```

### Pattern 6: Prisma Migration for DcfOverride

**Verified current schema:** `DcfOverride` has `growthRate1 Decimal?`, `growthRate2 Decimal?`, `discountRate Decimal?`, `projectionYears Int?`, `notes String?`. Missing: `terminalGrowthRate`, `stage1Years`, `stage2Years`, `baseFcf`.

**Verified dev.db state:** File is 0 bytes (empty — never seeded). Zero rows in `DcfOverride`. Safe to drop `projectionYears` with no data loss.

**Target schema after migration:**
```prisma
model DcfOverride {
  id                 String   @id @default(cuid())
  userId             String
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  ticker             String
  baseFcf            Decimal? // User-editable FCF override (critical for null FCF state)
  growthRate1        Decimal? // Stage 1 annual growth rate (decimal, e.g. 0.15 = 15%)
  growthRate2        Decimal? // Stage 2 annual growth rate
  terminalGrowthRate Decimal? // Terminal/perpetuity growth rate (NEW)
  discountRate       Decimal? // WACC / required return
  stage1Years        Int?     // Number of Stage 1 years (REPLACES projectionYears)
  stage2Years        Int?     // Number of Stage 2 years (NEW)
  notes              String?
  updatedAt          DateTime @updatedAt

  @@unique([userId, ticker])
}
```

**Migration command:**
```bash
npx prisma migrate dev --name add_dcf_three_stage_fields
```

### Pattern 7: Entry-Point Links in Holdings and Watchlist Tables

**Verified HoldingsTable structure (`src/components/holdings-table.tsx`):** Has 11 columns (Ticker, Qty, Avg Cost, Current Price, Unrealized P&L, P&L %, P/E, P/B, Div Yield, D/E, EV/EBITDA). Adding a 12th column is possible but wide. A link on the Ticker cell is cleaner.

**Verified WatchlistTable structure (`src/components/watchlist-table.tsx`):** Has 7 columns. Has a remove button column (last column). Consistent to add a DCF button adjacent to the remove button, or make ticker cell a link.

**Recommended approach — link in the Ticker cell (both tables):**
```typescript
// In HoldingsTable — replace:
<TableCell className="font-medium">{row.ticker}</TableCell>
// With:
<TableCell className="font-medium">
  <Link href={`/dcf/${row.ticker}`} className="hover:underline text-foreground">
    {row.ticker}
  </Link>
</TableCell>
```
This avoids adding a column to an already-wide table and gives the DCF link natural discoverability (clicking on ticker = go deeper on that stock).

**For WatchlistTable — same Ticker cell link approach:**
```typescript
// Replace:
<TableCell><span className="font-bold">{row.ticker}</span></TableCell>
// With:
<TableCell>
  <Link href={`/dcf/${row.ticker}`} className="font-bold hover:underline text-foreground">
    {row.ticker}
  </Link>
</TableCell>
```

### Anti-Patterns to Avoid

- **Calling `getCachedFundamentals()` in the DCF RSC page:** This function calls `isFundamentalsStale()` and may trigger a live Yahoo Finance API fetch if the cache is stale (up to several seconds). The DCF page must use `prisma.fundamentalsCache.findUnique()` directly — the cache is the authoritative source for DCF defaults.
- **Passing Decimal or BigInt objects across RSC boundary:** `FundamentalsCache.freeCashFlow` and `sharesOutstanding` are `BigInt?`. `PriceCache.close` and all `DcfOverride` rate fields are `Decimal?`. All must be converted before the boundary. See Decision [02-03] and Decision [03-03].
- **Computing DCF in the API route:** The math is pure and has no DB dependency — it belongs in `lib/dcf.ts` called client-side. Server-side computation would require a round-trip to update the displayed result.
- **Showing $0 or computing with FCF = 0 when `freeCashFlow` is null:** When `apiDefaults.fcf === null` and no user override exists, show the "Data unavailable — enter FCF manually" banner. Do NOT substitute 0 — the result is always misleading. See Decision [v1.1 research].
- **Stale closure in debounced save:** Inside the `setTimeout` callback, capturing `inputs` state by reference captures the value at closure time. Capture the complete current value explicitly before the `setTimeout` call.
- **Attempting `prisma.dcfOverride.upsert()` before schema migration:** TypeScript will report errors for `terminalGrowthRate`, `stage1Years`, `stage2Years`, `baseFcf` if the migration hasn't run and the Prisma client hasn't been regenerated.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Input validation on API routes | Custom validation logic | Zod v4 (already installed) | Type-safe, `safeParse` pattern consistent with all existing routes; Zod v4 gotcha: use `.transform()` not `.toUpperCase()` |
| UI primitives | Custom styled inputs/cards | shadcn Card, Input, Button, Badge, Skeleton | Confirmed installed: `card.tsx`, `input.tsx`, `button.tsx`, `badge.tsx`, `skeleton.tsx` all exist in `src/components/ui/` |
| Debounce utility | Custom hook or library | Inline `useRef<ReturnType<typeof setTimeout> \| null>` pattern | Used verbatim in `ticker-search-input.tsx` and `depot-share-manager.tsx`; consistent, zero dependencies |
| KPI formatting | Custom number formatter | `formatKpi(value, decimals)` from `src/lib/format-kpi.ts` | Returns 'N/A' for null — enforced by test; already handles the N/A constraint; DCF results values should use it |
| BigInt/Decimal serialization | Custom replacer | Inline: `Number(bigIntVal)`, `.toNumber()`, JSON replacer `(_, v) => typeof v === 'bigint' ? v.toString() : v` | Pattern established in Decision [02-03], confirmed in `stocks/[ticker]/route.ts` |

**Key insight:** The DCF formula itself is genuinely simple arithmetic — ~25 lines of TypeScript. The complexity in this phase is entirely in UX: dual-column display, null FCF state, auto-save debounce, schema migration, and RSC boundary serialization. No financial library adds value.

---

## Common Pitfalls

### Pitfall 1: DcfOverride Schema Missing Three-Stage Fields

**What goes wrong:** The existing `DcfOverride` model has `growthRate1`, `growthRate2`, `discountRate`, `projectionYears`, `notes`. It lacks `terminalGrowthRate`, `stage1Years`, `stage2Years`, and `baseFcf`. TypeScript will report errors when trying to access these fields on the Prisma-generated type.

**Why it happens:** Schema scaffolded before the three-stage model was locked in CONTEXT.md.

**How to avoid:** Run `npx prisma migrate dev --name add_dcf_three_stage_fields` and `npx prisma generate` as Task 1 before writing any application code. Verify the generated Prisma client type includes the new fields.

**Verified:** dev.db is 0 bytes (empty). No existing DcfOverride rows. `projectionYears` can be dropped without data loss.

**Warning signs:** `Property 'terminalGrowthRate' does not exist on type 'DcfOverride'` TypeScript error.

### Pitfall 2: `discountRate <= terminalGrowthRate` Causing Division by Zero

**What goes wrong:** Gordon Growth Model terminal value formula: `TV = FCF_next / (discountRate - terminalGrowthRate)`. If user sets terminalGrowthRate ≥ discountRate (e.g., terminal = 12%, discount = 10%), the formula produces Infinity or a negative nonsensical value.

**Why it happens:** User-editable inputs with no enforced relationship between rates.

**How to avoid:** `computeDcf()` must guard this case and return `{ error: "invalid_rates" }`. The results panel must detect `isDcfError(result)` and show an inline persistent warning (not a toast — user must see it while editing):
```typescript
if (isDcfError(result)) {
  return <p className="text-destructive text-sm">
    Discount rate must exceed terminal growth rate
  </p>;
}
```

**Why persistent (not toast):** The user is actively editing numbers — a toast disappears before they can act on it. Show inline in the results panel where the invalid result would otherwise appear.

### Pitfall 3: BigInt / Decimal RSC Boundary Errors

**What goes wrong:** `FundamentalsCache.freeCashFlow` and `sharesOutstanding` are `BigInt?`. `PriceCache.close` and `DcfOverride` rate fields are `Decimal?`. If passed as-is to a client component, Next.js serialization throws `TypeError: Do not know how to serialize a BigInt`.

**Why it happens:** Well-documented project constraint (Decision [02-03]). `NextResponse.json()` silently drops BigInt fields (which is worse — silent data loss).

**How to avoid:**
```typescript
// BigInt → number (safe for FCF and sharesOutstanding; see Yahoo provider for actual magnitudes)
const fcf = fundamentalsRow?.freeCashFlow != null
  ? Number(fundamentalsRow.freeCashFlow)  // e.g. 100000000000 for $100B FCF
  : null;

// Decimal → number
const discountRate = overrideRow?.discountRate?.toNumber() ?? null;

// Int? fields (stage1Years, stage2Years) are already plain numbers — no conversion needed
const stage1Years = overrideRow?.stage1Years ?? null;
```

**Verified in:** `src/app/(app)/depots/[id]/page.tsx` — `quote.price` converted via `new Prisma.Decimal(quote.price)`, KPI fields via `.toFixed()`.

### Pitfall 4: FCF from FundamentalsCache May Be Negative

**What goes wrong:** `freeCashFlow` can be legitimately negative (high-growth companies reinvesting heavily; e.g., Amazon historically). Negative `baseFcf` as DCF input produces negative intrinsic value — mathematically valid but alarming-looking.

**Why it happens:** Yahoo Finance reports trailing twelve months FCF (`financialData.freeCashflow`), which can be negative. The `yahooProvider.ts` converts it to BigInt preserving the sign.

**How to avoid:** Do NOT silently treat negative FCF as null. Display the raw FCF value prominently in the inputs panel. When `baseFcf < 0`, show a subtle note in the results panel: "FCF is negative — results may not be meaningful for this company." Let the computation run — negative intrinsic value is informative data.

### Pitfall 5: Stale Closure in Debounced Save Handler

**What goes wrong:** The debounce callback captures the `inputs` state object at the time the timeout was set, not the time it fires. If the user rapidly changes multiple fields, the saved data may reflect an intermediate state.

**Why it happens:** JavaScript closures capture variables by reference; React `useState` setter updates don't mutate the existing object — `inputs` inside the closure always refers to the snapshot from when the timeout was set.

**How to avoid:** Capture the full intended save payload before entering `setTimeout`:
```typescript
function handleInputChange(field: keyof DcfInputs, value: number) {
  const nextInputs = { ...inputs, [field]: value }; // full snapshot for save
  setInputs(nextInputs);                             // update React state

  if (debounceRef.current) clearTimeout(debounceRef.current);
  debounceRef.current = setTimeout(async () => {
    await fetch(`/api/dcf/${ticker}`, {
      method: "PUT",
      body: JSON.stringify(nextInputs), // use captured snapshot, not closure over `inputs`
    });
  }, DEBOUNCE_MS);
}
```

### Pitfall 6: Yahoo Finance `sharesOutstanding` Scale

**What goes wrong:** `sharesOutstanding` from Yahoo's `defaultKeyStatistics.sharesOutstanding` is the actual share count — not in millions. For AAPL (~15.5B shares), `Number(sharesOutstanding)` ≈ 15,500,000,000. Dividing total intrinsic value by this large number gives the correct per-share value.

**Why it happens:** The magnitudes are large — easy to misidentify the unit.

**How to avoid:** The computation is straightforward: `intrinsicValuePerShare = intrinsicValueTotal / sharesOutstanding`. The units work correctly if FCF is in dollars and sharesOutstanding is in shares — intrinsicValuePerShare comes out in dollars per share. Verified from `yahoo-provider.ts`: `sharesOutstanding: toBigInt(result?.defaultKeyStatistics?.sharesOutstanding)` where `toBigInt = (value) => BigInt(Math.round(value))` — confirms Yahoo provides actual count.

**Note for dev verification:** Add a `console.log` in the RSC page during dev to confirm `Number(fundamentalsRow.sharesOutstanding)` for a known ticker (e.g., AAPL should be ~15.5B, not 15.5).

### Pitfall 7: DcfPage Route Must Be Inside `(app)` Route Group

**What goes wrong:** Creating the page at `src/app/dcf/[ticker]/page.tsx` instead of `src/app/(app)/dcf/[ticker]/page.tsx` bypasses the `AppShell` layout and the page renders without the sidebar/nav.

**Why it happens:** Route groups `(app)` apply the `AppShell` layout — easy to miss when creating new route segments.

**How to avoid:** Create at `src/app/(app)/dcf/[ticker]/page.tsx`. The `(app)/layout.tsx` renders `<AppShell>{children}</AppShell>` which provides the sidebar, mobile nav, and session boundary.

### Pitfall 8: `DcfCalculator` Reset Handler Must Not Trigger Auto-Save

**What goes wrong:** Clicking "Reset to API data" programmatically resets all inputs to `apiDefaults`. If `handleInputChange` is called for each field, it triggers 7 separate debounced saves. The last save may overwrite the deletion.

**Why it happens:** The Reset handler calls the same state-update path as user edits.

**How to avoid:** The Reset handler calls the `DELETE /api/dcf/[ticker]` endpoint directly (which calls `prisma.dcfOverride.deleteMany()`), then resets local state to `apiDefaults`. It does NOT call `handleInputChange` per field. Cancel any in-flight debounce timer in the reset handler:
```typescript
async function handleReset() {
  if (debounceRef.current) clearTimeout(debounceRef.current); // cancel pending save
  await fetch(`/api/dcf/${ticker}`, { method: "DELETE" });
  setInputs(apiDefaults);
  setSavedOverride(null);
  setSaveStatus("idle");
}
```

---

## Code Examples

Verified patterns from actual codebase:

### BigInt Conversion (verified from yahoo-provider.ts)

```typescript
// Yahoo Finance reports actual dollar amounts (not millions)
// freeCashFlow: BigInt(Math.round(financialData.freeCashflow))
// sharesOutstanding: BigInt(Math.round(defaultKeyStatistics.sharesOutstanding))
// Both can be null if the field is absent from Yahoo response

const fcf = fundamentalsRow?.freeCashFlow != null
  ? Number(fundamentalsRow.freeCashFlow)  // BigInt → number (actual dollars)
  : null;

const shares = fundamentalsRow?.sharesOutstanding != null
  ? Number(fundamentalsRow.sharesOutstanding)  // BigInt → number (actual share count)
  : null;
```

### Deriving API Default Inputs from FundamentalsCache

```typescript
// src/lib/dcf.ts
export function deriveApiDefaults(
  fcf: number | null,
  sharesOutstanding: number | null
): Partial<DcfInputs> {
  return {
    baseFcf: fcf,                              // null → trigger "data unavailable" state
    sharesOutstanding: sharesOutstanding ?? 1, // 1 avoids division by zero if missing
    ...DCF_DEFAULTS,
  };
}
```

### Dual Column: detecting user overrides

```typescript
// "Your Inputs" column shows a different result when ANY field differs from apiDefaults
const apiInputsForCompute: DcfInputs = {
  baseFcf: apiDefaults.fcf ?? 0,
  sharesOutstanding: apiDefaults.sharesOutstanding ?? 1,
  ...DCF_DEFAULTS,
};
// Do NOT compute when FCF is null (shows misleading $0 result)
const apiResult = apiDefaults.fcf !== null
  ? computeDcf(apiInputsForCompute)
  : null;

const hasOverrides = savedOverride !== null; // simplest check; server is source of truth
```

### FCF Unavailability State (highlighted input)

```typescript
// In DcfCalculator client component
const fcfUnavailable = apiDefaults.fcf === null && (inputs.baseFcf === null || inputs.baseFcf === undefined);

// Render with highlighted border on FCF input when unavailable:
<Input
  type="number"
  value={inputs.baseFcf ?? ""}
  onChange={...}
  className={cn(
    "w-full",
    fcfUnavailable && "border-yellow-500 ring-1 ring-yellow-500/50"
  )}
/>

// Banner above results:
{fcfUnavailable && (
  <div className="rounded-md border border-yellow-500/50 bg-yellow-500/10 p-3 text-sm text-yellow-700 dark:text-yellow-400">
    Data unavailable — enter FCF manually to compute intrinsic value
  </div>
)}
```

### Vitest Test Structure for computeDcf (mirrors holdings.test.ts)

```typescript
// src/lib/__tests__/dcf.test.ts
import { describe, it, expect } from 'vitest';
import { computeDcf, computeMarginOfSafety, DCF_DEFAULTS, isDcfError } from '@/lib/dcf';

describe('computeDcf', () => {
  const baseInputs = {
    baseFcf: 1_000_000,       // $1M FCF
    sharesOutstanding: 1_000_000, // 1M shares
    ...DCF_DEFAULTS,
  };

  it('computes positive intrinsic value for positive FCF', () => {
    const result = computeDcf(baseInputs);
    expect(isDcfError(result)).toBe(false);
    if (!isDcfError(result)) {
      expect(result.intrinsicValuePerShare).toBeGreaterThan(0);
    }
  });

  it('returns error when discountRate <= terminalGrowthRate', () => {
    const result = computeDcf({ ...baseInputs, discountRate: 0.03, terminalGrowthRate: 0.03 });
    expect(isDcfError(result)).toBe(true);
    if (isDcfError(result)) expect(result.error).toBe('invalid_rates');
  });

  it('returns error for zero sharesOutstanding', () => {
    const result = computeDcf({ ...baseInputs, sharesOutstanding: 0 });
    expect(isDcfError(result)).toBe(true);
  });

  it('produces negative intrinsicValue for negative FCF', () => {
    const result = computeDcf({ ...baseInputs, baseFcf: -500_000 });
    if (!isDcfError(result)) {
      expect(result.intrinsicValuePerShare).toBeLessThan(0);
    }
  });
});

describe('computeMarginOfSafety', () => {
  it('shows positive margin when intrinsic > market', () => {
    const { marginPct } = computeMarginOfSafety(150, 100);
    expect(marginPct).toBe(50); // 50% undervalued
  });

  it('shows negative margin when market > intrinsic', () => {
    const { marginPct } = computeMarginOfSafety(80, 100);
    expect(marginPct).toBe(-20); // 20% overvalued
  });

  it('returns 0% for zero market price', () => {
    const { marginPct } = computeMarginOfSafety(100, 0);
    expect(marginPct).toBe(0);
  });
});
```

### Entry-Point Link (Ticker cell, both tables)

```typescript
// In holdings-table.tsx and watchlist-table.tsx — import at top:
import Link from "next/link";

// In TableRow — replace ticker cell:
// Holdings:
<TableCell className="font-medium">
  <Link href={`/dcf/${row.ticker}`} className="hover:underline hover:text-primary">
    {row.ticker}
  </Link>
</TableCell>

// Watchlist:
<TableCell>
  <Link href={`/dcf/${row.ticker}`} className="font-bold hover:underline hover:text-primary">
    {row.ticker}
  </Link>
</TableCell>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single-stage DCF (one growth rate + terminal) | Three-stage DCF (near-term / mid-term / terminal) | CONTEXT.md decision | Requires 4 new schema fields; more expressive model |
| Server-side DCF computation (API response with result) | Client-side pure function (synchronous, no round-trip) | Architecture decision | Live updates on every keystroke; testable in isolation; no latency |
| `projectionYears Int?` (single year count) | `stage1Years Int?` + `stage2Years Int?` (two explicit counts) | Three-stage model decision | Old field replaced; safe to drop (zero rows in dev.db) |

---

## Open Questions

1. **`sharesOutstanding` null for some tickers**
   - What we know: Yahoo's `defaultKeyStatistics.sharesOutstanding` is absent for many non-US ETFs and some foreign tickers. When null, `apiDefaults.sharesOutstanding` is null, and per-share calculation cannot run.
   - What's unclear: Whether the "Data unavailable" state should cover both `fcf === null` AND `sharesOutstanding === null`, or only FCF.
   - Recommendation: Treat `sharesOutstanding === null` as a separate condition — show a secondary "Shares outstanding unavailable — enter manually" prompt. The `baseFcf` input should have a companion `sharesOutstanding` input (both visible in the inputs panel). Claude's discretion: the CONTEXT.md explicitly says "Base FCF is visible and editable" — extend this to sharesOutstanding since it's equally critical for per-share calculation.

2. **Entry-point link vs DCF button in holdings table**
   - What we know: HoldingsTable has 11 columns; already wide on smaller screens.
   - Recommendation confirmed: Use Ticker cell as link (avoids adding a 12th column). Both tables follow the same approach for consistency. This is the most compact option.

3. **`notes` field in DcfOverride after migration**
   - What we know: The existing `notes String?` field exists in the current schema.
   - What's unclear: Whether to keep or drop it (CONTEXT.md has no notes input in the DCF UI).
   - Recommendation: Keep `notes String?` — it doesn't hurt, and removing it is a breaking migration if the field ever has data in production.

4. **Mobile layout for two-column DCF calculator**
   - What we know: The CONTEXT.md specifies "inputs panel on the left, live-updating results panel on the right" (desktop two-column layout).
   - What's unclear: Mobile breakpoint behavior (the app uses `hidden md:flex` patterns throughout).
   - Recommendation (Claude's discretion): Stack vertically on mobile — inputs panel above, results panel below. Use `flex flex-col lg:flex-row` or `md:grid md:grid-cols-2`. Established mobile-first pattern from existing pages.

---

## Validation Architecture

> `workflow.nyquist_validation` is not present in `.planning/config.json` — skipping this section.

---

## Sources

### Primary (HIGH confidence)
- Project codebase — `/home/martin/prsnl_wlth/prisma/schema.prisma` — DcfOverride exact fields confirmed: `growthRate1`, `growthRate2`, `discountRate`, `projectionYears`, `notes`. Missing: `terminalGrowthRate`, `stage1Years`, `stage2Years`, `baseFcf`.
- Project codebase — `/home/martin/prsnl_wlth/src/lib/stock/yahoo-provider.ts` — Verified `freeCashFlow` and `sharesOutstanding` are actual dollar/share counts (not millions); sign preserved for negative FCF; `toBigInt(Math.round(value))` conversion.
- Project codebase — `/home/martin/prsnl_wlth/src/lib/stock/provider.ts` — StockFundamentals interface: `freeCashFlow: bigint | null`, `sharesOutstanding: bigint | null`.
- Project codebase — `/home/martin/prsnl_wlth/src/app/(app)/watchlist/page.tsx` — RSC data loading pattern; `fundamentalsCache.findMany` batch; Decimal `.toFixed()` before RSC boundary.
- Project codebase — `/home/martin/prsnl_wlth/src/app/(app)/depots/[id]/page.tsx` — BigInt/Decimal serialization; `Number(bigInt)`, `.toFixed()`, `.toNumber()` patterns confirmed.
- Project codebase — `/home/martin/prsnl_wlth/src/components/ticker-search-input.tsx` — `useRef<ReturnType<typeof setTimeout> | null>` debounce type confirmed.
- Project codebase — `/home/martin/prsnl_wlth/src/components/depot-share-manager.tsx` — Alternative debounce pattern (useEffect-driven); confirmed `clearTimeout(debounceRef.current)` pattern.
- Project codebase — `/home/martin/prsnl_wlth/src/app/api/watchlist/entries/route.ts` — Zod v4 `.transform()` gotcha documented inline; `new Response(JSON.stringify(...))` pattern.
- Project codebase — `/home/martin/prsnl_wlth/src/app/api/watchlist/entries/[id]/route.ts` — `deleteMany` pattern for safe delete without throw-on-missing-row confirmed.
- Project codebase — `/home/martin/prsnl_wlth/src/app/api/stocks/[ticker]/route.ts` — BigInt replacer `(_, v) => typeof v === 'bigint' ? v.toString() : v` confirmed.
- Project codebase — `/home/martin/prsnl_wlth/vitest.config.ts` — `include: ['src/**/*.test.ts']`, `environment: 'node'`, `globals: true`, `alias @ → ./src`.
- Project codebase — `/home/martin/prsnl_wlth/src/lib/format-kpi.ts` — Confirmed returns 'N/A' for null; `formatKpi(value, decimals = 2)`.
- Project codebase — `/home/martin/prsnl_wlth/src/components/holdings-table.tsx` — HoldingsTable has 11 columns; no existing DCF column.
- Project codebase — `/home/martin/prsnl_wlth/src/components/watchlist-table.tsx` — WatchlistTable has 7 columns; remove button in last column.
- Project codebase — `/home/martin/prsnl_wlth/src/components/app-shell.tsx` — Nav: Dashboard, Depots, Watchlist only; DCF not in nav (accessed via ticker links).
- Project codebase — `/home/martin/prsnl_wlth/prisma/dev.db` — 0 bytes (empty); zero DcfOverride rows; safe to drop `projectionYears`.
- Project codebase — `/home/martin/prsnl_wlth/package.json` — Confirmed: no `financejs` or other financial library; Vitest `^4.0.18` in devDependencies; `react-hook-form ^7.71.2` present but not needed here.

### Secondary (MEDIUM confidence)
- Gordon Growth Model terminal value formula — standard financial modeling practice, textbook-grade arithmetic
- Three-stage DCF as value-investing tool — standard approach (e.g., Damodaran's Aswath methodology)

### Tertiary (LOW confidence)
- Yahoo Finance coverage for non-US tickers (ALV.DE, 7203.T) for FCF/sharesOutstanding — FailedYahooValidationError handling exists in provider, but field availability unverified empirically

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — uses only existing project dependencies confirmed from package.json and `/src/components/ui/`
- Architecture: HIGH — directly mirrors established RSC + client component patterns verified by reading watchlist/page.tsx and depots/[id]/page.tsx line by line
- DCF math: HIGH — Gordon Growth Model is textbook arithmetic; guard conditions (discountRate <= terminalGrowthRate, sharesOutstanding = 0) are exhaustive for the formula's failure modes
- Schema migration: HIGH — exact missing fields identified from schema.prisma; dev.db confirmed empty (0 bytes); projectionYears safe to drop
- Data shapes: HIGH — yahoo-provider.ts read; BigInt conversion verified (actual dollars/shares, not millions); sign preserved for negative FCF
- Pitfalls: HIGH — stale closure, DCF route group, reset handler, entry-point column concerns all derived from reading actual code

**Research date:** 2026-02-26
**Valid until:** 2026-03-28 (stable stack; no fast-moving dependencies)
