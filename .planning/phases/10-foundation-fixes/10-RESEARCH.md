# Phase 10: Foundation Fixes - Research

**Researched:** 2026-02-28
**Domain:** Next.js 16 RSC/client component patterns, shadcn/ui, React Hook Form, Prisma, REST API design
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Transaction edit/delete
- Three-dot (⋮) action menu at the end of each transaction row with "Edit" and "Delete" options
- Edit reuses the existing `AddTransactionDialog` component, pre-filled with the transaction's current values; button label changes to "Save Changes"
- Type and ticker are locked (read-only) after creation; date, quantity, price, fees, and notes are editable
- Delete triggers a standard confirmation dialog ("Are you sure?") with Cancel and Delete buttons; Delete button styled in red/destructive

#### Dividend currency display
- Each dividend row must show the stock's native dividend currency (from the Dividend model's `currency` field), not the depot's currency
- Native currency only — no FX conversion or estimated equivalent
- Per-row currency label inline with the amount is sufficient (e.g., "USD 1.20"); no separate Currency column needed
- Current implementation already passes `d.currency` from the Dividend table — verify the data path is correct end-to-end and fix if the depot currency is being substituted anywhere

### Claude's Discretion
- Navigation cleanup: removing `MobileBottomNav` from `app-shell.tsx` and adjusting `pb-16` padding — straightforward removal
- Ticker-to-DCF navigation: already implemented via `<Link href={/dcf/${ticker}}>` in holdings and watchlist tables — verify working, fix if broken
- Valuation data loading for newly added stocks: investigate and fix the stale data issue (likely a cache invalidation or revalidation gap)
- Watchlist "In Depot" badge: placement, styling, and data flow for cross-referencing depot holdings — Badge component exists

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| NAV-01 | User sees only one navigation mechanism on mobile (hamburger menu); bottom tab bar is removed | Remove `<MobileBottomNav />` from `app-shell.tsx` and `pb-16` padding on main — straightforward deletion |
| NAV-02 | Holdings and watchlist rows link directly to `/dcf/[ticker]` for that stock | Already implemented in both `holdings-table.tsx` and `watchlist-table.tsx` — verify/fix if broken |
| NAV-03 | All financial numbers use tabular-nums spacing; KPI card values use large typography (text-2xl+) | Apply `font-variant-numeric: tabular-nums` via Tailwind `tabular-nums` class to numeric cells across tables |
| NAV-04 | Mobile top bar uses frosted glass effect (`backdrop-blur`) with contextual page title | Update the mobile top bar div in `app-shell.tsx` from `bg-background` to `backdrop-blur-md bg-background/80` |
| NAV-05 | Active nav item uses left border accent instead of background highlight | Replace `bg-accent` active class with `border-l-2 border-primary` pattern on both sidebar and sheet nav items |
| TXN-01 | User can edit an existing transaction via dialog pre-filled with current values | Extend `AddTransactionDialog` with edit-mode prop + pre-fill; add `PUT` handler to transactions API route; add three-dot menu to `TransactionHistory` |
| TXN-02 | User can delete a transaction with confirmation dialog | Add `DELETE` handler to a new `[transactionId]` API route; use shadcn `AlertDialog` for confirmation |
| TXN-03 | Quick-add repeat mode keeps form open pre-filled after each submission | Add "Add Another" mode to `AddTransactionDialog` — after success, reset only numeric fields, keep type/currency/ticker |
| ANLX-01 | Watchlist shows "In Depot" badge for stocks user already owns in any depot | Pass owned tickers set from server; render `<Badge>In Depot</Badge>` in watchlist rows |
| ANLX-02 | Dividend calendar displays native currency per dividend row (no FX conversion) | Data path already correct (`d.currency` flows through); verify display component is not overriding with depot currency |
| FIX-01 | Valuation data loads correctly for newly added stocks without requiring page refresh | Root cause: `warmTickerCache` runs after POST response but depot page RSC re-renders via `router.refresh()` which may race; fix by ensuring KPI polling (like watchlist) or await timing is correct |
</phase_requirements>

## Summary

Phase 10 is a collection of six distinct bug fixes and UX improvements, all within the existing codebase with no new dependencies needed. The work divides into three clusters: (1) navigation cleanup — remove the duplicate mobile bottom nav bar and apply three cosmetic polish items (tabular nums, frosted glass, border accent active state); (2) transaction CRUD — extend the existing `AddTransactionDialog` for edit mode and add a new `[transactionId]` API route for `PUT`/`DELETE`; (3) data correctness fixes — investigate and fix the valuation loading race on new stocks, add an "In Depot" badge to `WatchlistTable` by passing owned tickers from the server, and verify the dividend currency display path.

The most complex task is the transaction edit/delete feature because it requires coordinating three layers: the `TransactionHistory` component (action menu), the `AddTransactionDialog` (edit mode extension), and a new API route (`PUT /api/depots/[id]/transactions/[txnId]` and `DELETE /api/depots/[id]/transactions/[txnId]`). The rest are surgical one-file changes.

For FIX-01, the root cause analysis confirms the hypothesis from STATE.md: `warmTickerCache` is awaited synchronously when the price cache is empty, but `fundamentalsCache` may race against `router.refresh()` in `DepotHoldingsSection`. The depot page fetches fundamentals directly from DB (`prisma.fundamentalsCache.findMany`) — if `warmTickerCache` has not finished writing by the time the RSC re-render executes, the row shows null. The fix is to ensure `router.refresh()` is called only after the POST response 201 is received and the cache is confirmed warm.

**Primary recommendation:** No new npm packages required. All work uses existing shadcn components (`DropdownMenu`, `AlertDialog`/`Dialog`, `Badge`), React Hook Form, Zod, Prisma, and Next.js 16 Route Handlers.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.1.6 | RSC pages + Route Handlers | Project framework |
| React | 19.2.3 | Client components, state | Project framework |
| Prisma | 7.4.1 | DB access for new API routes | Project ORM |
| React Hook Form | 7.71.2 | Form state for edit dialog | Already used in `AddTransactionDialog` |
| Zod | 4.3.6 | Schema validation for PUT route | Already used in POST handler |
| shadcn/ui | — | `DropdownMenu`, `AlertDialog`, `Badge`, `Dialog` | All already installed |
| lucide-react | 0.575.0 | `MoreVertical` icon for three-dot menu | Already installed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `date-fns` | existing | Date formatting | Already used in `TransactionHistory` |
| Tailwind CSS | existing | `tabular-nums`, `backdrop-blur`, `border-l-2` utilities | CSS-only changes |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Extending `AddTransactionDialog` | Separate `EditTransactionDialog` | Duplication; reuse is correct per user decision |
| `AlertDialog` for delete confirmation | Custom Dialog | `AlertDialog` is the shadcn semantic component for destructive actions |

**Installation:**
```bash
# No new packages needed — all components already in project
```

## Architecture Patterns

### Recommended Project Structure

New files needed:
```
src/app/api/depots/[id]/transactions/[txnId]/route.ts   # PUT + DELETE handlers
```

Edited files:
```
src/components/app-shell.tsx              # Remove MobileBottomNav, pb-16, add frosted glass, border accent nav
src/components/transaction-history.tsx    # Add action menu column + edit/delete handlers
src/components/add-transaction-dialog.tsx # Add edit mode: initialValues prop, locked fields, "Save Changes" label
src/components/watchlist-table.tsx        # Add "In Depot" badge; needs ownedTickers prop
src/app/(app)/watchlist/page.tsx         # Query owned tickers, pass to WatchlistClient → WatchlistTable
src/components/watchlist-client.tsx       # Thread ownedTickers down to WatchlistTable
src/components/depot-holdings-section.tsx # (verify) router.refresh() timing for FIX-01
```

### Pattern 1: Edit Mode Dialog Extension

**What:** Pass `initialValues` and `mode: 'edit' | 'add'` props to `AddTransactionDialog`. When `mode='edit'`, use `useForm({ defaultValues: initialValues })`, lock type/ticker fields, and call `PUT` instead of `POST` on submit.

**When to use:** Existing dialog has all the form structure needed; avoids code duplication.

**Example:**
```typescript
// Extending AddTransactionDialog props
interface AddTransactionDialogProps {
  depotId: string;
  sellOptions: Array<{ symbol: string; quantity: string }>;
  onAdded?: () => void;
  // Edit mode additions:
  mode?: 'add' | 'edit';
  initialValues?: Partial<FormValues> & { id?: string };
  onEdited?: () => void;
}

// Inside component, derive submit target
const isEdit = mode === 'edit' && initialValues?.id;
const method = isEdit ? 'PUT' : 'POST';
const url = isEdit
  ? `/api/depots/${depotId}/transactions/${initialValues.id}`
  : `/api/depots/${depotId}/transactions`;
```

### Pattern 2: Three-Dot Action Menu (DropdownMenu)

**What:** Add a final table column with `MoreVertical` icon button. On click, show `DropdownMenu` with Edit and Delete items. Keep delete confirmation in a separate `AlertDialog` state.

**When to use:** Per user decision — three-dot menu at end of each transaction row.

**Example:**
```typescript
import { MoreVertical } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

// In table row:
<TableCell>
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
        <MoreVertical className="h-4 w-4" />
        <span className="sr-only">Actions</span>
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem onSelect={() => setEditTarget(row)}>Edit</DropdownMenuItem>
      <DropdownMenuItem
        className="text-destructive"
        onSelect={() => setDeleteTarget(row.id)}
      >
        Delete
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</TableCell>
```

### Pattern 3: Delete Confirmation (AlertDialog)

**What:** Render `AlertDialog` controlled by `deleteTarget` state. When Delete is confirmed, call `DELETE /api/depots/[id]/transactions/[txnId]`, then `router.refresh()`.

**Example:**
```typescript
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

<AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
      <AlertDialogDescription>
        This transaction will be permanently deleted.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction
        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
        onClick={handleConfirmDelete}
      >
        Delete
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

### Pattern 4: New [txnId] API Route (PUT + DELETE)

**What:** Create `src/app/api/depots/[id]/transactions/[txnId]/route.ts`. Re-use same `canWrite` auth helper from the parent route. `PUT` validates partial editable fields (date, quantity, price, fees, notes) with Zod. `DELETE` calls `prisma.transaction.deleteMany` with ownership guard.

**Key constraint:** Type and ticker are NOT updatable via PUT (locked per user decision).

**Example:**
```typescript
// PUT handler — only editable fields
const UpdateTransactionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  quantity: z.coerce.number().positive().optional(),
  price: z.coerce.number().positive().optional(),
  fees: z.coerce.number().min(0).optional(),
  currency: z.string().length(3).transform(s => s.toUpperCase()).optional(),
  notes: z.string().max(500).optional(),
});

// DELETE handler
await prisma.transaction.deleteMany({
  where: {
    id: txnId,
    depot: { id: depotId, OR: [{ ownerId: userId }, { shares: { some: { userId, accessLevel: 'write' } } }] },
  },
});
```

### Pattern 5: "In Depot" Badge on Watchlist

**What:** Server-side query of all tickers held in any of the user's owned depots. Pass as `ownedTickers: Set<string>` (serialized as array for RSC boundary) down to `WatchlistTable`. Render `<Badge variant="secondary">In Depot</Badge>` next to the ticker name when match found.

**Data path:**
```
watchlist/page.tsx (RSC)
  → queries prisma.transaction for all user's depots → computes holdings → derives Set<ticker>
  → passes ownedTickers: string[] to WatchlistClient
WatchlistClient
  → passes ownedTickers to WatchlistTable
WatchlistTable
  → renders Badge on matching rows
```

**Example query:**
```typescript
// In watchlist/page.tsx — add after existing queries
const ownedTransactions = await prisma.transaction.findMany({
  where: { depot: { ownerId: session.user.id } },
  select: { ticker: true, type: true, quantity: true, price: true, fees: true },
  orderBy: { date: 'asc' },
});
const ownedHoldings = computeHoldings(ownedTransactions);
// Only tickers with positive quantity are "In Depot"
const ownedTickers = [...ownedHoldings.entries()]
  .filter(([, h]) => h.quantity.greaterThan(0))
  .map(([ticker]) => ticker);
```

### Pattern 6: FIX-01 — Valuation Race Root Cause and Fix

**What the bug is:**
1. User adds a BUY transaction via `AddTransactionDialog`
2. POST handler calls `await warmTickerCache(ticker)` when cache is empty — writes both price and fundamentals to DB
3. `AddTransactionDialog.onSubmit` returns 201, calls `onAdded()` → `setIsRefreshing(true)` + `router.refresh()`
4. `router.refresh()` triggers RSC re-render of `DepotPage`
5. The RSC executes `prisma.fundamentalsCache.findMany({ where: { ticker: { in: tickers } } })`

**The race:** The fundamentals write from `warmTickerCache` may complete before the RSC re-query — this should work. However, if the cache was previously warm (has stale data older than 7 days), `warmTickerCache` skips the write in favor of a background `after()` call. The stale record is returned by `findMany` — but the `isLoading` skeleton disappears because `router.refresh()` completes.

**Actual symptom described (FIX-01):** Valuation data doesn't appear without a second manual page refresh. This maps to: price data loads (from `getCachedQuoteSWR` which SWRs from stale cache), but fundamentals show null because for a **newly added stock** the price cache may be hot from a background SWR but the fundamentals cache is cold (`readLatestPrice` for price, `findMany` from FundamentalsCache for fundamentals). When `warmTickerCache` is called but fundamentals fetch returns null from provider, the row stays null.

**Most likely fix:** After transaction POST returns 201, `DepotHoldingsSection` calls `router.refresh()` immediately. The RSC re-render runs before any background `after()` warmup has written to DB. The correct fix is to verify: (a) `warmTickerCache` runs synchronously before 201 response for cold tickers (already implemented); (b) for already-cached-but-stale tickers, the stale data returns anyway so no refresh is needed. The real gap is that `holdings-table.tsx` shows Skeleton when `isLoading && row.peRatio === null` — but `isLoading` is cleared when `holdings` prop reference changes (on RSC re-render). If the RSC re-render returns stale null fundamentals, `isLoading` clears and shows "N/A" instead of the real value.

**Fix approach:** Apply the same polling approach used in `watchlist-client.tsx` — after a BUY transaction is added, poll `/api/stocks/[ticker]` until fundamentals appear, then update the KPI row optimistically. This decouples the fundamentals display from the RSC re-render timing entirely.

### Anti-Patterns to Avoid

- **Calling `router.refresh()` and expecting immediate DB consistency:** `after()` callbacks run after the response is sent; subsequent RSC renders may not see the written data.
- **Separate EditTransactionDialog component:** User decided to reuse `AddTransactionDialog`; a separate component duplicates 400 lines of form logic.
- **Mutating transaction type/ticker in PUT route:** User explicitly locked these fields post-creation. Reject any attempt to change them.
- **Using `DropdownMenuSeparator` between Edit and Delete without visual destructive styling:** Always style the Delete item with `text-destructive` class.
- **Passing a full Map or Set across RSC boundary:** Serialize to `string[]` array, reconstruct `Set` in client component.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Delete confirmation UI | Custom modal with raw div/portal | `AlertDialog` from shadcn/ui | Already installed; correct a11y semantics |
| Three-dot action menu | Custom positioned div | `DropdownMenu` from shadcn/ui | Already installed; handles keyboard nav, focus trap |
| Form state for edit mode | Custom useState per field | React Hook Form `reset(initialValues)` | Form already uses RHF; `reset()` pre-fills all fields at once |
| Frosted glass effect | Custom CSS | Tailwind `backdrop-blur-md bg-background/80` | One-liner utility class |
| Tabular number alignment | Custom font-feature-settings | Tailwind `tabular-nums` class | Maps to `font-variant-numeric: tabular-nums` |

**Key insight:** Every UI primitive needed for this phase is already installed in the project. No new npm installs required.

## Common Pitfalls

### Pitfall 1: TransactionHistory Needs to Become a Client Component
**What goes wrong:** `TransactionHistory` is currently `'use client'` but receives props from the RSC depot page. Adding edit/delete requires state (`deleteTarget`, `editTarget`) and event handlers. This is fine — it's already a client component. However, the `AddTransactionDialog` in edit mode needs to be rendered inside `TransactionHistory`, not in `DepotPage`, so the actions are co-located.
**Why it happens:** Depot page renders `TransactionHistory` as a child; the action dialog state must live where the row data is.
**How to avoid:** Render edit `AddTransactionDialog` and `AlertDialog` inside `TransactionHistory` with their own state. Pass `depotId` as a prop (add to `TransactionHistoryProps`).

### Pitfall 2: `router.refresh()` After Edit/Delete
**What goes wrong:** After a successful `PUT` or `DELETE`, the UI must reflect the change. Calling `router.refresh()` from inside `TransactionHistory` (a client component) requires `useRouter()`.
**Why it happens:** Client components can't import RSC data-fetching; they must trigger a server-side re-render via `router.refresh()`.
**How to avoid:** Add `useRouter()` to `TransactionHistory` (already using it in `DepotHoldingsSection`). Call `router.refresh()` after confirmed success.

### Pitfall 3: React Hook Form Reset in Edit Mode
**What goes wrong:** `useForm({ defaultValues: X })` only reads `defaultValues` on first mount. If `initialValues` prop changes (e.g., user opens a different row's edit dialog), the form doesn't update.
**Why it happens:** RHF caches `defaultValues` at mount time.
**How to avoid:** Call `form.reset(initialValues)` inside a `useEffect` that watches `initialValues` or the dialog `open` state.
**Warning signs:** Form shows values from previously opened row when editing a different row.

### Pitfall 4: Locked Fields Must Be Truly Read-Only
**What goes wrong:** Setting `disabled` on the `TickerSearchInput` or the `Select` for type is not enough — disabled inputs still submit their value. But more importantly, the controlled component needs `readOnly`-style rendering.
**How to avoid:** For the type `Select` in edit mode, replace with a plain text display or `disabled` Select (value still readable, not submittable since edit schema excludes type). For the ticker field in edit mode, use a static `Input` with `readOnly` or just render static text — not the `TickerSearchInput` autocomplete component.

### Pitfall 5: "In Depot" Badge Data Freshness
**What goes wrong:** `WatchlistClient` holds `rows` in local state (for optimistic KPI updates). If the user adds a new depot holding in another tab and comes back to watchlist, the badge won't appear until the page is refreshed.
**Why it happens:** `ownedTickers` is fetched at RSC render time and passed as a static prop.
**How to avoid:** This is acceptable for phase 10. The badge is best-effort at page load time. Do not add real-time synchronization — out of scope.

### Pitfall 6: FIX-01 — Knowing When to Trigger KPI Polling
**What goes wrong:** The `DepotHoldingsSection` needs to trigger KPI polling for specific tickers after a BUY transaction is added, similar to how `watchlist-client.tsx` polls `/api/stocks/[ticker]` after a watchlist add.
**Why it happens:** `warmTickerCache` runs synchronously in the POST handler, but the RSC re-render from `router.refresh()` may execute before the background `after()` warmup writes fundamentals (for existing-but-stale tickers). Additionally, network delays could cause a race.
**How to avoid:** After `onAdded()` callback fires, identify the ticker of the newly added transaction and start polling `/api/stocks/[ticker]` until both price and fundamentals are populated. Update the specific holding row when data arrives. End polling when data arrives or after timeout. The ticker is available in the form values at time of submit — pass it via `onAdded(ticker?: string)` callback signature.

### Pitfall 7: Duplicate nav items in NavItems array
**What goes wrong:** Both `app-shell.tsx` and `mobile-nav.tsx` define their own `navItems` array with identical content.
**Why it happens:** `MobileBottomNav` in `mobile-nav.tsx` has its own copy.
**How to avoid:** When deleting `MobileBottomNav`, also remove the import from `app-shell.tsx`. The `mobile-nav.tsx` file can remain (or be deleted as dead code per STATE.md pending todo).

## Code Examples

Verified patterns from existing codebase:

### Removing MobileBottomNav (NAV-01)
```typescript
// app-shell.tsx — before
import { MobileBottomNav } from "@/components/mobile-nav";
// ...
<main className="flex-1 overflow-auto pb-16 md:pb-0">  // pb-16 pads for bottom nav
// ...
<MobileBottomNav />  // ← DELETE this line

// After:
// Remove the import line
// Change pb-16 → remove (or keep md:pb-0 as just empty string)
<main className="flex-1 overflow-auto">
// Delete <MobileBottomNav /> entirely
```

### Frosted Glass Mobile Top Bar (NAV-04)
```typescript
// app-shell.tsx — before
<div className="flex md:hidden h-14 items-center px-4 border-b border-border sticky top-0 bg-background z-10">

// After — add backdrop-blur and semi-transparent bg:
<div className="flex md:hidden h-14 items-center px-4 border-b border-border sticky top-0 bg-background/80 backdrop-blur-md z-10">
```

### Active Nav Border Accent (NAV-05)
```typescript
// app-shell.tsx sidebar nav — before
pathname.startsWith(href)
  ? "bg-accent text-accent-foreground"
  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"

// After — left border accent instead of background:
pathname.startsWith(href)
  ? "border-l-2 border-primary text-foreground bg-accent/30 pl-[10px]"  // pl-[10px] = px-3 minus 2px border
  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
// Note: same pattern must be applied to both sidebar AND sheet nav items
```

### Tabular Nums (NAV-03)
```typescript
// Apply to numeric TableCell columns in holdings-table.tsx, watchlist-table.tsx, transaction-history.tsx
// Before:
<TableCell className="text-right text-muted-foreground text-sm">
// After:
<TableCell className="text-right text-muted-foreground text-sm tabular-nums">
// Also apply to KPI card values with text-2xl:
<span className="text-2xl font-bold tabular-nums">123.45</span>
```

### Passing ownedTickers to WatchlistTable (ANLX-01)
```typescript
// watchlist/page.tsx addition:
const ownedTransactions = await prisma.transaction.findMany({
  where: { depot: { ownerId: session.user.id } },
  select: { ticker: true, type: true, quantity: true, price: true, fees: true },
  orderBy: { date: 'asc' },
});
const ownedHoldings = computeHoldings(ownedTransactions);
const ownedTickers = [...ownedHoldings.entries()]
  .filter(([, h]) => h.quantity.greaterThan(0))
  .map(([ticker]) => ticker);

// Pass to WatchlistClient:
<WatchlistClient initialRows={rows} initialAllTags={allTags} ownedTickers={ownedTickers} />

// watchlist-table.tsx WatchlistRow interface — add field:
// (no schema change — computed server-side, passed as prop)
interface WatchlistTableProps {
  rows: WatchlistRow[];
  ownedTickers: string[];  // ← add
  // ... existing props
}

// In row render:
{ownedTickers.includes(row.ticker) && (
  <Badge variant="secondary" className="text-xs">In Depot</Badge>
)}
```

### ANLX-02 Verification
```typescript
// dividends/page.tsx already passes:
currency: d.currency,  // ← from Dividend model, correct

// dividend-calendar-table.tsx already renders:
{row.currency} {row.estPayout}  // ← correct
// and:
&times;{row.sharesHeld} shares @ {row.currency} {row.amountPerShare}  // ← correct

// Action: Verify visually that no depot currency is being substituted.
// If `d.currency` is empty/null for some Dividend rows → that's the bug to trace in the Dividend seeding/fetching logic.
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Next.js Page Router | App Router with RSC | Next.js 13+ | Server components fetch data; client components handle interactivity |
| next/router `router.push` for refresh | `useRouter().refresh()` (App Router) | Next.js 13 | Triggers RSC re-render without full navigation |
| `AlertDialog` from custom implementation | shadcn/ui `AlertDialog` | Project start | Correct a11y roles (alertdialog, not dialog) for destructive actions |
| `after()` for background work | `after()` from `next/server` | Next.js 15 | Runs post-response; may cause race with immediate RSC re-render |

## Open Questions

1. **Is the ANLX-02 (dividend currency) bug actually present?**
   - What we know: Server code passes `d.currency` from the Dividend model; `dividend-calendar-table.tsx` renders `{row.currency}`. The data path looks correct.
   - What's unclear: Whether any Dividend rows have `currency` populated incorrectly (e.g., depot currency was stored instead of stock native currency during ingestion).
   - Recommendation: During implementation, inspect 2-3 Dividend DB rows and verify `currency` matches the expected stock native currency (e.g., USD for AAPL, EUR for BMW.DE). If correct, this task is just verification. If wrong, the fix is in the dividend seeding/refresh logic.

2. **FIX-01: Exact trigger condition**
   - What we know: `warmTickerCache` awaits both price and fundamentals writes before the POST 201 is sent (for cold tickers). The hypothesis is a RSC render race.
   - What's unclear: Whether the bug affects only cold (never-cached) tickers or also warm-but-stale tickers.
   - Recommendation: During implementation, test with: (a) a brand new ticker never added before; (b) a ticker whose cache was last updated >7 days ago. If (a) works but (b) doesn't, the stale-while-revalidate `after()` path for fundamentals is the culprit (not cold cache). The poll-on-add approach fixes both.

3. **NAV-03: Which pages have KPI cards with text-2xl?**
   - What we know: Requirements say "KPI card values use large typography (text-2xl+)".
   - What's unclear: Which specific components render KPI cards — `depot-kpi-cards.tsx` exists, need to verify if it already uses `text-2xl` or needs updating.
   - Recommendation: During implementation, check `depot-kpi-cards.tsx` and any dashboard-style components for numeric display sizes.

## Sources

### Primary (HIGH confidence)
- Direct codebase inspection — `app-shell.tsx`, `transaction-history.tsx`, `add-transaction-dialog.tsx`, `watchlist-table.tsx`, `watchlist-client.tsx`, `dividend-calendar-table.tsx`, `holdings-table.tsx`, `depot-holdings-section.tsx`, `mobile-nav.tsx`, `dividends/page.tsx`, `watchlist/page.tsx`, `depots/[id]/page.tsx`, `api/depots/[id]/transactions/route.ts`, `lib/stock/service.ts`, `lib/stock/cache.ts`
- Prisma schema — Transaction, WatchlistEntry, Dividend models verified
- `package.json` — dependency versions verified

### Secondary (MEDIUM confidence)
- Next.js App Router `router.refresh()` behavior — based on project usage patterns verified in `depot-holdings-section.tsx` and `watchlist-client.tsx`
- `after()` post-response timing behavior — inferred from code comments and Next.js 15 release notes pattern (training knowledge, HIGH confidence per widespread project usage)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries verified from package.json and source files
- Architecture: HIGH — all integration points verified by reading actual source files; patterns derived from existing codebase conventions
- Pitfalls: HIGH — pitfalls identified from reading actual code paths; not speculative

**Research date:** 2026-02-28
**Valid until:** 2026-03-28 (stable stack; no fast-moving dependencies)
