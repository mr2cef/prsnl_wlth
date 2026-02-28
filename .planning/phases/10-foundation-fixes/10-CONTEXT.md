# Phase 10: Foundation Fixes - Context

**Gathered:** 2026-02-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Eliminate regressions and add zero-dependency UX improvements: remove duplicate mobile navigation, fix valuation data loading, add transaction edit/delete, show "In Depot" badge on watchlist, correct dividend currency display, and ensure ticker-to-DCF navigation works from holdings and watchlist.

</domain>

<decisions>
## Implementation Decisions

### Transaction edit/delete
- Three-dot (⋮) action menu at the end of each transaction row with "Edit" and "Delete" options
- Edit reuses the existing AddTransactionDialog component, pre-filled with the transaction's current values; button label changes to "Save Changes"
- Type and ticker are locked (read-only) after creation; date, quantity, price, fees, and notes are editable
- Delete triggers a standard confirmation dialog ("Are you sure?") with Cancel and Delete buttons; Delete button styled in red/destructive

### Dividend currency display
- Each dividend row must show the stock's native dividend currency (from the Dividend model's `currency` field), not the depot's currency
- Native currency only — no FX conversion or estimated equivalent
- Per-row currency label inline with the amount is sufficient (e.g., "USD 1.20"); no separate Currency column needed
- Current implementation already passes `d.currency` from the Dividend table — verify the data path is correct end-to-end and fix if the depot currency is being substituted anywhere

### Claude's Discretion
- Navigation cleanup: removing MobileBottomNav from app-shell.tsx and adjusting `pb-16` padding — straightforward removal
- Ticker-to-DCF navigation: already implemented via `<Link href={/dcf/${ticker}}>` in holdings and watchlist tables — verify working, fix if broken
- Valuation data loading for newly added stocks: investigate and fix the stale data issue (likely a cache invalidation or revalidation gap)
- Watchlist "In Depot" badge: placement, styling, and data flow for cross-referencing depot holdings — Badge component exists

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches for the undiscussed areas.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `AddTransactionDialog` (src/components/add-transaction-dialog.tsx): Can be extended with edit mode, pre-fill props, and locked fields
- `Dialog` component (src/components/ui/dialog.tsx): Used for confirmation dialogs
- `Badge` component (src/components/ui/badge.tsx): For "In Depot" indicator on watchlist
- `DropdownMenu` component (src/components/ui/dropdown-menu.tsx): For three-dot row action menu
- `formatKpi` utility (src/lib/format-kpi.ts): For consistent number formatting

### Established Patterns
- Table components use shadcn Table with consistent column structure
- Transactions are serialized as string Decimals (Prisma Decimal → toFixed → string props)
- Server components fetch data, client components render with typed row interfaces
- Mobile-first responsive: `md:` breakpoint for desktop

### Integration Points
- `TransactionHistory` (src/components/transaction-history.tsx): Add action menu column, pass edit/delete handlers
- `AppShell` (src/components/app-shell.tsx): Remove `<MobileBottomNav />` and `pb-16` padding
- `DividendCalendarTable` (src/components/dividend-calendar-table.tsx): Verify currency data path
- `WatchlistTable` (src/components/watchlist-table.tsx): Add "In Depot" badge, needs depot holdings data
- `HoldingsTable` (src/components/holdings-table.tsx): Verify valuation columns load on new stock add

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 10-foundation-fixes*
*Context gathered: 2026-02-28*
