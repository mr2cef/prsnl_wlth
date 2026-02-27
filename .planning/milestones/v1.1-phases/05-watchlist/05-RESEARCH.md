# Phase 5: Watchlist — Research

**Researched:** 2026-02-25
**Domain:** Next.js RSC data fetching, Prisma many-to-many relations, tag filtering, Route Handlers, shadcn/ui Table + Badge
**Confidence:** HIGH

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| WTCH-01 | User can add and remove stocks from their personal watchlist via live ticker search | WatchlistEntry schema exists; `/api/stocks/search` already works; need POST/DELETE `/api/watchlist/entries` + client dialog |
| WTCH-02 | User can create tags and assign multiple tags to watchlist entries | Tag + WatchlistTag schema exists; need POST `/api/watchlist/tags` and PATCH/PUT `/api/watchlist/entries/[id]/tags` |
| WTCH-03 | User can filter their watchlist by one or more tags | Client-side filtering via React state on pre-loaded data; no extra API call needed |
| WTCH-04 | User can see current price, P/E, and Dividend Yield for each watchlist entry | Batch `prisma.fundamentalsCache.findMany` + `prisma.priceCache` pattern from Phase 4; formatKpi already exists |
</phase_requirements>

---

## Summary

Phase 5 builds a personal watchlist page at `/watchlist`. The Prisma schema already fully defines the three required tables (`WatchlistEntry`, `Tag`, `WatchlistTag`) — they were created in the initial migration (20260222211157_init) and are therefore already in the live database. No new migration is needed. This makes Phase 5 a pure application-layer build: RSC page, API routes, and client components.

The page is a React Server Component that loads the authenticated user's full watchlist in a single compound Prisma query (entries with nested tags and nested stock/fundamentals). It passes serialized data to a `'use client'` `WatchlistTable` component that handles tag-filter state locally — no client-side data fetching after initial render. KPI columns (current price, P/E, Dividend Yield) use the `formatKpi` utility already delivered in Phase 4 and follow the exact same batch-query + RSC-serialization pattern established there.

The add-stock flow reuses `TickerSearchInput` (already exists). Tags are managed inline per-entry via a shadcn Badge + Popover/Dialog pattern. Filtering is controlled by toggle-able tag Badges above the table; selecting one or more tags shows only entries that have ALL (or ANY — see Open Questions) selected tags. All mutations (add entry, remove entry, create tag, assign tag) go through Next.js Route Handlers with Zod validation, following the exact same structure as `/api/depots/[id]/transactions/route.ts`.

**Primary recommendation:** Build as one RSC page (`/watchlist/page.tsx`) with three supporting components (`WatchlistTable`, `AddToWatchlistDialog`, `WatchlistTagFilter`) and four API routes (`/api/watchlist/entries`, `/api/watchlist/entries/[id]`, `/api/watchlist/tags`, `/api/watchlist/entries/[id]/tags`). No new npm packages required.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Prisma (installed) | ^7.4.1 | Load entries with nested tags; batch FundamentalsCache query | Existing pattern; compound `include` loads all data in minimal queries |
| Next.js RSC (installed) | 16.1.6 | Server-side data fetching before render | Established in every app page; session auth via `auth.api.getSession` |
| React (installed) | 19.2.3 | Client-side tag filter state with `useState` | WatchlistTable is a `'use client'` component to support filter interactivity |
| Zod (installed) | ^4.3.6 | API route request validation | Used in every existing Route Handler |
| shadcn/ui (installed) | via shadcn@3.8.5 | Table, Badge, Dialog, Button, Input | All already installed; Badge needed for tags — verify it exists |
| lucide-react (installed) | ^0.575.0 | `Plus`, `X`, `Search` icons | Already used throughout app |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `formatKpi` (local) | Phase 4 deliverable | Format P/E, Dividend Yield with N/A fallback | Required for WTCH-04; already in `src/lib/format-kpi.ts` |
| `TickerSearchInput` (local) | Phase 3.1 deliverable | Live ticker search in add-stock dialog | Reuse as-is for BUY mode; WTCH-01 |
| `react-hook-form` + `@hookform/resolvers` (installed) | ^7.71.2 / ^5.2.2 | Form handling in add-stock dialog | Already used in AddTransactionDialog |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Client-side tag filtering on pre-loaded data | Server-side filtering with query params + router.push | Pre-loaded is simpler (watchlists are small, <100 entries typical); no page reload on filter toggle |
| shadcn Badge for tags | Custom pill CSS | Badge is already installed and styled; no need for custom component |
| Route Handlers for mutations | Server Actions | Project uses Route Handlers exclusively (all existing mutations use fetch + /api/* routes); maintain consistency |

**Installation:**
```bash
# No new packages required — verify Badge is installed
ls src/components/ui/badge.tsx   # should exist — confirmed in file listing
```

---

## Architecture Patterns

### Recommended Project Structure
```
src/
├── app/
│   ├── (app)/
│   │   └── watchlist/
│   │       └── page.tsx              # NEW: RSC — loads entries, fundamentals, passes to client
│   └── api/
│       └── watchlist/
│           ├── entries/
│           │   ├── route.ts          # NEW: GET (list) + POST (add entry)
│           │   └── [id]/
│           │       ├── route.ts      # NEW: DELETE (remove entry)
│           │       └── tags/
│           │           └── route.ts  # NEW: PUT (replace tag set for an entry)
│           └── tags/
│               └── route.ts          # NEW: GET (list user tags) + POST (create tag)
├── components/
│   ├── watchlist-table.tsx           # NEW: 'use client' — table with tag filter state
│   ├── add-to-watchlist-dialog.tsx   # NEW: 'use client' — ticker search + add button
│   └── watchlist-tag-filter.tsx      # NEW: 'use client' — toggleable tag badge filter strip
```

### Pattern 1: Compound Prisma Load in RSC Page

**What:** Load the full watchlist with tags and fundamentals in a single RSC, using `include` for relations and a parallel `findMany` for FundamentalsCache. Serialize all Decimal fields before the RSC boundary.

**When to use:** Any RSC page that needs relational data + KPI cache data.

**Example:**
```typescript
// /watchlist/page.tsx (RSC)
const session = await auth.api.getSession({ headers: await headers() });
if (!session) redirect('/login');

// Load entries with nested tags and stock name
const entries = await prisma.watchlistEntry.findMany({
  where: { userId: session.user.id },
  include: {
    stock: { select: { name: true, currency: true } },
    tags: { include: { tag: true } },
  },
  orderBy: { addedAt: 'asc' },
});

const tickers = entries.map((e) => e.ticker);

// Batch-fetch fundamentals (never getCachedFundamentals per ticker at render)
const fundamentalsRows = await prisma.fundamentalsCache.findMany({
  where: { ticker: { in: tickers } },
  select: { ticker: true, peRatio: true, dividendYield: true },
});
const fundamentalsMap = new Map(fundamentalsRows.map((r) => [r.ticker, r]));

// Batch-fetch latest prices via getCachedQuote (safe: checks cache first)
const quotes = await Promise.all(tickers.map((t) => getCachedQuote(t)));
const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

// Serialize for RSC boundary
const rows = entries.map((e) => {
  const f = fundamentalsMap.get(e.ticker) ?? null;
  const q = quoteMap.get(e.ticker) ?? null;
  return {
    id: e.id,
    ticker: e.ticker,
    name: e.stock?.name ?? null,
    tags: e.tags.map((wt) => ({ id: wt.tag.id, name: wt.tag.name })),
    currentPrice: q?.price != null ? String(q.price) : null,
    currency: q?.currency ?? e.stock?.currency ?? null,
    peRatio: f?.peRatio?.toFixed(2) ?? null,
    dividendYield: f?.dividendYield?.toFixed(6) ?? null,  // ×100 at display layer
  };
});

// Load all user tags for the filter strip and tag assignment UI
const allTags = await prisma.tag.findMany({
  where: { userId: session.user.id },
  orderBy: { name: 'asc' },
});
```

### Pattern 2: Client-Side Tag Filtering

**What:** Pass all rows and all tags as props to `WatchlistTable`. The client component holds `selectedTagIds: Set<string>` in `useState`. Filter rows to those whose `tags` array contains all selected tag IDs (intersection = "AND" semantics). Empty selection = show all.

**When to use:** Small, bounded data sets (<200 rows) where filtering on server adds round-trip cost without benefit.

**Example:**
```typescript
// watchlist-table.tsx ('use client')
const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());

function toggleTag(id: string) {
  setSelectedTagIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
}

const visibleRows = selectedTagIds.size === 0
  ? rows
  : rows.filter((r) => [...selectedTagIds].every((tid) =>
      r.tags.some((t) => t.id === tid)
    ));
```

### Pattern 3: Watchlist Mutation Route Handlers

**What:** Route Handlers under `/api/watchlist/` handle all writes. Follow the same structure as `/api/depots/[id]/transactions/route.ts`: import auth + prisma, validate with Zod, upsert Stock FK before WatchlistEntry insert, return JSON.

**When to use:** All add/remove/tag-assign operations from client components.

**Example:**
```typescript
// /api/watchlist/entries/route.ts — POST add entry
export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });

  const body = await request.json().catch(() => null);
  const result = AddEntrySchema.safeParse(body);
  if (!result.success) return new Response(JSON.stringify({ error: 'Validation failed' }), { status: 400 });

  const { ticker } = result.data;

  // Upsert Stock FK (same pattern as transaction creation)
  await prisma.stock.upsert({ where: { ticker }, create: { ticker }, update: {} });

  const entry = await prisma.watchlistEntry.create({
    data: { userId: session.user.id, ticker },
  });

  return new Response(JSON.stringify({ id: entry.id }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}
```

### Pattern 4: Tag Assignment via PUT (Replace Semantics)

**What:** Tag assignment uses PUT with the full desired tag ID array. Server deletes all existing `WatchlistTag` rows for the entry, then creates the new set in a Prisma transaction. This is simpler than PATCH (add/remove individual tags) and avoids race conditions.

**When to use:** Any many-to-many assignment where UI sends the complete desired state.

**Example:**
```typescript
// /api/watchlist/entries/[id]/tags/route.ts — PUT
export async function PUT(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return unauthorizedResponse();

  // Verify entry belongs to this user
  const entry = await prisma.watchlistEntry.findFirst({
    where: { id, userId: session.user.id },
    select: { id: true },
  });
  if (!entry) return notFoundResponse();

  const body = await request.json().catch(() => null);
  const result = z.object({ tagIds: z.array(z.string()) }).safeParse(body);
  if (!result.success) return badRequestResponse();

  // Replace tag set atomically
  await prisma.$transaction([
    prisma.watchlistTag.deleteMany({ where: { entryId: id } }),
    prisma.watchlistTag.createMany({
      data: result.data.tagIds.map((tagId) => ({ entryId: id, tagId })),
    }),
  ]);

  return new Response(null, { status: 204 });
}
```

### Pattern 5: Navigation — Add Watchlist to App Shell

**What:** The `/watchlist` route needs a nav link in `app-shell.tsx` and `mobile-nav.tsx`. Both files define `navItems` arrays; add a `{ href: '/watchlist', label: 'Watchlist', icon: Bookmark }` entry.

**When to use:** Whenever a new top-level route is added to the `(app)` route group.

**Example:**
```typescript
// In app-shell.tsx and mobile-nav.tsx
import { LayoutDashboard, Briefcase, Bookmark } from 'lucide-react';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/depots', label: 'Depots', icon: Briefcase },
  { href: '/watchlist', label: 'Watchlist', icon: Bookmark },  // NEW
];
```

### Anti-Patterns to Avoid

- **Calling `getCachedFundamentals` per entry at page render:** Same prohibition as holdings table (STATE.md decision). Use `prisma.fundamentalsCache.findMany` batch query.
- **Passing Prisma Decimal or Date objects as RSC props:** Serialize before boundary — `.toFixed()` for Decimal, `.toISOString()` for DateTime.
- **Server-side filtering by tag with URL query params:** Adds network round-trip and URL pollution. Client-side state is sufficient for watchlists.
- **Calling `getCachedQuote` and triggering live API on render:** `getCachedQuote` is cache-first — it calls the provider only when cache is stale. This is acceptable at render time for quotes (unlike fundamentals where staleness check can still incur DB cost). Use `Promise.all` to parallelize.
- **Creating Tag with user-supplied ID:** Tags are `@id @default(cuid())`. Never accept an ID from the client — generate server-side.
- **Forgetting `@@unique([userId, ticker])` on WatchlistEntry:** The schema enforces this. Adding the same ticker twice will throw a Prisma unique constraint error (P2002). Catch and return 409.
- **Forgetting `@@unique([userId, name])` on Tag:** Same applies to tag creation. Return 409 if tag name already exists for user.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| KPI null formatting | Custom `value ?? 'N/A'` per column | `formatKpi(value, decimals)` from `src/lib/format-kpi.ts` | Already built + tested in Phase 4; watchlist has 2 KPI columns (P/E + Div Yield) |
| Ticker search | Custom search input | `TickerSearchInput` with `mode='BUY'` | Already built in Phase 3.1; supports debounce + cache + dropdown |
| Dividend yield display | `formatKpi(dividendYield)` directly | `(parseFloat(dividendYield) * 100).toFixed(2) + '%'` | dividendYield stored as 0.023 fraction; must ×100 for display (established convention, STATE.md + Phase 4) |
| Tag UI | Custom checkbox list | shadcn Badge (toggle variant) for selected/unselected state | Badges already installed; toggleable with `variant` switching |
| Atomic tag replacement | DELETE loop + INSERT loop | `prisma.$transaction([deleteMany, createMany])` | Prevents partial state if one operation fails |
| Auth check per route | Custom session helper | `auth.api.getSession({ headers: request.headers })` | Identical to all other Route Handlers in codebase |

**Key insight:** Three Phase 4 deliverables (`formatKpi`, batch FundamentalsCache pattern, RSC serialization convention) directly eliminate the hardest parts of WTCH-04. Phase 5 extends proven patterns rather than creating new ones.

---

## Common Pitfalls

### Pitfall 1: Prisma Unique Constraint Errors Not Handled

**What goes wrong:** Client calls POST `/api/watchlist/entries` twice for the same ticker, or POST `/api/watchlist/tags` with an existing tag name. Prisma throws `PrismaClientKnownRequestError` with code `P2002`.
**Why it happens:** `@@unique([userId, ticker])` on WatchlistEntry and `@@unique([userId, name])` on Tag are enforced by SQLite.
**How to avoid:** Wrap `prisma.watchlistEntry.create` in a try/catch; check `error.code === 'P2002'` and return HTTP 409 with a descriptive message.
**Warning signs:** Unhandled 500 errors on duplicate add operations.

### Pitfall 2: Stock FK Not Upserted Before WatchlistEntry Insert

**What goes wrong:** User adds a ticker that has never been transacted (e.g., it's in watchlist only). `prisma.watchlistEntry.create` with `ticker: 'XYZ'` throws a foreign key constraint error because `Stock` row doesn't exist.
**Why it happens:** `WatchlistEntry.ticker` is a FK to `Stock.ticker`. Same issue as transaction creation.
**How to avoid:** `await prisma.stock.upsert({ where: { ticker }, create: { ticker }, update: {} })` before `watchlistEntry.create`. This is the established project pattern (used in transaction creation).
**Warning signs:** POST `/api/watchlist/entries` returns 500 for tickers not previously held.

### Pitfall 3: Tag Ownership Not Verified on Tag Assignment

**What goes wrong:** Client sends a `tagId` in PUT `/api/watchlist/entries/[id]/tags` that belongs to a different user. Prisma creates a `WatchlistTag` row linking another user's tag to this user's entry.
**Why it happens:** `WatchlistTag` only references `tagId` — no ownership check at the join table level.
**How to avoid:** Before `$transaction`, verify all `tagIds` belong to `session.user.id` with `prisma.tag.findMany({ where: { id: { in: tagIds }, userId: session.user.id } })` and check count === tagIds.length.
**Warning signs:** Cross-user tag leakage (security issue).

### Pitfall 4: Decimal Cannot Cross RSC Boundary

**What goes wrong:** Pass `peRatio` (a `Prisma.Decimal | null`) as a prop to `WatchlistTable` — silent failure or runtime error.
**Why it happens:** Known project constraint, STATE.md decision `[03-03]`.
**How to avoid:** `fundamentals?.peRatio?.toFixed(2) ?? null` in the RSC serialization step.
**Warning signs:** KPI columns blank even when DB has values.

### Pitfall 5: dividendYield Displayed as Raw Fraction

**What goes wrong:** P/E shows "18.50", Dividend Yield shows "0.02" (raw fraction instead of "2.30%").
**Why it happens:** Yahoo Finance stores yield as decimal fraction (0.023 = 2.3%). The display must multiply by 100 and add `%`.
**How to avoid:** In `WatchlistTable` JSX, for the dividendYield column: `row.dividendYield !== null ? \`${(parseFloat(row.dividendYield) * 100).toFixed(2)}%\` : 'N/A'`. Same convention as `HoldingsTable`.
**Warning signs:** Dividend yields 100× smaller than known market values.

### Pitfall 6: Tag Filter Semantics — AND vs OR

**What goes wrong:** User selects tags "Tech" and "Dividend". Expected: entries matching both tags. Actual: entries matching either tag (OR). Or vice versa.
**Why it happens:** Filter semantics are not specified in WTCH-03 ("filter by one or more tags").
**How to avoid:** Use AND semantics (intersection) — show only entries that have ALL selected tags. This is more useful for refinement (narrowing). Implement as `selectedTagIds.every(tid => row.tags.some(t => t.id === tid))`.
**Warning signs:** Filter produces unexpectedly large result sets when multiple tags selected.

---

## Code Examples

Verified patterns from codebase inspection:

### RSC Page — Watchlist Data Load
```typescript
// Source: pattern from src/app/(app)/depots/[id]/page.tsx + schema.prisma
// /watchlist/page.tsx

const entries = await prisma.watchlistEntry.findMany({
  where: { userId: session.user.id },
  include: {
    stock: { select: { name: true, currency: true } },
    tags: { include: { tag: { select: { id: true, name: true } } } },
  },
  orderBy: { addedAt: 'asc' },
});

const tickers = entries.map((e) => e.ticker);

const [fundamentalsRows, quotes] = await Promise.all([
  prisma.fundamentalsCache.findMany({
    where: { ticker: { in: tickers } },
    select: { ticker: true, peRatio: true, dividendYield: true },
  }),
  Promise.all(tickers.map((t) => getCachedQuote(t))),
]);

const fundamentalsMap = new Map(fundamentalsRows.map((r) => [r.ticker, r]));
const quoteMap = new Map(tickers.map((t, i) => [t, quotes[i]]));

const rows: WatchlistRow[] = entries.map((e) => {
  const f = fundamentalsMap.get(e.ticker) ?? null;
  const q = quoteMap.get(e.ticker) ?? null;
  return {
    id: e.id,
    ticker: e.ticker,
    name: e.stock?.name ?? null,
    tags: e.tags.map((wt) => ({ id: wt.tag.id, name: wt.tag.name })),
    currentPrice: q?.price != null ? String(q.price) : null,
    currency: q?.currency ?? e.stock?.currency ?? null,
    peRatio: f?.peRatio?.toFixed(2) ?? null,
    dividendYield: f?.dividendYield?.toFixed(6) ?? null,
  };
});

const allTags = await prisma.tag.findMany({
  where: { userId: session.user.id },
  orderBy: { name: 'asc' },
  select: { id: true, name: true },
});
```

### WatchlistRow Interface
```typescript
// To be defined in watchlist-table.tsx
export interface WatchlistRow {
  id: string;
  ticker: string;
  name: string | null;
  tags: Array<{ id: string; name: string }>;
  currentPrice: string | null;   // serialized number string or null
  currency: string | null;
  peRatio: string | null;        // toFixed(2) or null
  dividendYield: string | null;  // toFixed(6) or null — display layer ×100 for %
}
```

### Tag Creation Route Handler
```typescript
// Source: pattern from /api/depots/[id]/transactions/route.ts
// /api/watchlist/tags/route.ts

const CreateTagSchema = z.object({
  name: z.string().min(1).max(50).transform((s) => s.trim()),
});

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { 'Content-Type': 'application/json' } });

  const body = await request.json().catch(() => null);
  const result = CreateTagSchema.safeParse(body);
  if (!result.success) return new Response(JSON.stringify({ error: 'Validation failed' }), { status: 400, headers: { 'Content-Type': 'application/json' } });

  try {
    const tag = await prisma.tag.create({
      data: { name: result.data.name, userId: session.user.id },
    });
    return new Response(JSON.stringify(tag), { status: 201, headers: { 'Content-Type': 'application/json' } });
  } catch (error: unknown) {
    if (error instanceof Error && 'code' in error && (error as { code: string }).code === 'P2002') {
      return new Response(JSON.stringify({ error: 'Tag already exists' }), { status: 409, headers: { 'Content-Type': 'application/json' } });
    }
    throw error;
  }
}
```

### Client-Side Tag Filter (WatchlistTable excerpt)
```typescript
// Source: standard React useState pattern
// watchlist-table.tsx ('use client')

const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());

function toggleTag(id: string) {
  setSelectedTagIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
}

// AND semantics: entry must have ALL selected tags
const visibleRows = selectedTagIds.size === 0
  ? rows
  : rows.filter((r) =>
      [...selectedTagIds].every((tid) => r.tags.some((t) => t.id === tid))
    );
```

### KPI Display in WatchlistTable
```typescript
// Source: established convention from HoldingsTable (holdings-table.tsx)
// P/E
<TableCell className="text-right text-muted-foreground text-sm">
  {formatKpi(row.peRatio)}
</TableCell>
// Dividend Yield — must ×100 (yield stored as decimal fraction 0.023 = 2.3%)
<TableCell className="text-right text-muted-foreground text-sm">
  {row.dividendYield !== null
    ? `${(parseFloat(row.dividendYield) * 100).toFixed(2)}%`
    : <span className="text-muted-foreground">N/A</span>}
</TableCell>
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Per-ticker fundamentals fetch at render | Batch `findMany` with `in` filter | Phase 4 | Single DB roundtrip; no provider calls at render |
| Inline `?? 'N/A'` per KPI column | `formatKpi(value)` utility | Phase 4 | Consistent N/A handling across all KPI surfaces |
| No watchlist in DB | WatchlistEntry + Tag + WatchlistTag tables | Initial migration (Phase 1 schema) | Tables exist; Phase 5 is application layer only |

**Deprecated/outdated:**
- None — Phase 5 is greenfield on top of existing infrastructure. The Prisma schema already has all necessary models.

---

## Open Questions

1. **Tag filter semantics: AND vs OR**
   - What we know: WTCH-03 says "filter by one or more tags" without specifying AND/OR
   - What's unclear: Whether "Tech AND Dividend" means entries with both, or entries with either
   - Recommendation: Implement AND (intersection). If a user selects two tags, they want to narrow the list, not widen it. Document in UI with a tooltip or label ("showing entries matching all selected tags").

2. **`getCachedQuote` at render time for quotes**
   - What we know: `getCachedQuote` triggers a live API call when the price cache is stale; this is acceptable behavior (it populates the cache)
   - What's unclear: Whether triggering live API calls for many tickers at watchlist render time could be slow on a cold cache (many new tickers added)
   - Recommendation: Use `Promise.all` for parallelism (same pattern as depot page). Acceptable trade-off: watchlist is the user's own page and occasional slow loads on first visit are acceptable. No special handling needed.

3. **Empty watchlist UX**
   - What we know: Holdings table shows "No holdings yet" empty state
   - What's unclear: Nothing — implement the same empty state pattern for watchlist
   - Recommendation: If `entries.length === 0`, render a centered message "Your watchlist is empty. Add a stock to get started." with the Add button inline.

4. **Tag assignment UI — dialog or inline**
   - What we know: Tags must be assignable per watchlist entry (WTCH-02); no UI pattern currently exists in the codebase for many-to-many assignment
   - What's unclear: Whether tags should be editable inline in the table row or via a separate dialog
   - Recommendation: Use a small Dialog (or Popover) per row triggered by a tag edit icon. Shows checkboxes for all user tags plus an input to create a new tag inline. On confirm, PUT the full tag ID array.

---

## Sources

### Primary (HIGH confidence)
- Codebase direct inspection: `prisma/schema.prisma` — WatchlistEntry, Tag, WatchlistTag all exist
- Codebase direct inspection: `prisma/migrations/20260222211157_init/migration.sql` — all three tables created in initial migration (no new migration needed)
- Codebase direct inspection: `src/components/ticker-search-input.tsx` — reusable for add-stock dialog
- Codebase direct inspection: `src/lib/format-kpi.ts` — already built and tested
- Codebase direct inspection: `src/components/holdings-table.tsx` — dividendYield display convention (×100)
- Codebase direct inspection: `src/app/(app)/depots/[id]/page.tsx` — RSC page pattern with batch fundamentals query
- Codebase direct inspection: `src/app/api/depots/[id]/transactions/route.ts` — Route Handler pattern with Zod + auth
- Codebase direct inspection: `src/components/ui/badge.tsx` — Badge component exists
- Project STATE.md decision `[03-03]`: Decimal cannot cross RSC boundary
- Project STATE.md decision `[v1.1 research]`: Watchlist must batch-read FundamentalsCache; no per-entry API calls at render

### Secondary (MEDIUM confidence)
- Prisma $transaction documentation: deleteMany + createMany in a transaction is a standard pattern for replacing join table records (verified by Prisma docs behavior, not looked up in this session but consistent with project's Prisma usage)

### Tertiary (LOW confidence)
- Tag filter AND vs OR semantics: no spec in REQUIREMENTS.md — recommendation based on UX reasoning only

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries already installed; schema tables confirmed in DB
- Architecture: HIGH — all patterns are exact analogs of existing working code
- Pitfalls: HIGH — RSC boundary, FK upsert, and unique constraint issues are all proven project patterns
- Tag assignment UI: MEDIUM — dialog vs popover vs inline is a discretionary choice not yet resolved

**Research date:** 2026-02-25
**Valid until:** 2026-03-27 (30 days — stable stack)
