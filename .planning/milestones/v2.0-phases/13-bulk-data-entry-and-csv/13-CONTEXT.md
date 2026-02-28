# Phase 13: Bulk Data Entry and CSV - Context

**Gathered:** 2026-02-28
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can enter multiple transactions at once via a multi-row form, export their depot's transaction history as a downloadable CSV, and import transactions from a CSV file with per-row validation and duplicate detection. No new transaction types, no schema changes, no cross-depot operations.

</domain>

<decisions>
## Implementation Decisions

### Multi-row entry form
- A "bulk entry" mode separate from the existing single-transaction quick-add dialog
- Spreadsheet-style table: multiple rows rendered simultaneously, each row has the same fields as the single-add form (type, ticker, date, quantity, price, fees, currency)
- User fills N rows and submits all in one action — not sequential one-by-one
- The existing quick-add repeat mode (form stays open pre-filled) remains unchanged alongside bulk entry

### CSV export
- Export button on the depot transaction history section — downloads a CSV file immediately (no server-side generation delay)
- Columns: date (YYYY-MM-DD), ticker, type, quantity, price, fees, currency, notes
- All transactions for the depot in the export — no filtering UI required
- Filename pattern: `{depot-name}-transactions-{YYYY-MM-DD}.csv`

### CSV import
- Upload interface on the depot page (button near transaction history)
- After file selection: show a preview table with all rows before committing
- Per-row validation errors highlighted inline in the preview table (missing required fields, invalid values)
- Duplicate detection runs before any rows are written — duplicates flagged in the preview
- User reviews the preview and confirms; only valid, non-duplicate rows are imported in a single batch
- Import format matches export format (same column names) for round-trip compatibility

### Claude's Discretion
- Exact multi-row form UX (inline editable table vs. stacked row-forms vs. modal with row list)
- Duplicate detection criteria (exact field combination to use — e.g., ticker + date + type + quantity + price)
- Whether bulk entry and CSV import/export are in the same UI section or separate entry points
- Error handling for partial import failures (if any rows fail server-side after client validation passes)

</decisions>

<specifics>
## Specific Ideas

- Success criteria is explicit: "form stays open pre-filled for quick consecutive entry" — this is the existing quick-add mode, not new work
- Success criteria: "per-row validation errors highlighted" — visual inline error state in the import preview table, not a summary error list
- Success criteria: "duplicate transactions flagged before any rows are written" — check happens before commit, not after

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `AddTransactionDialog` (`src/components/add-transaction-dialog.tsx`): Full single-row transaction form with react-hook-form + zod. Quick-add mode already implemented (resets numeric fields, keeps type/ticker/currency/date). Can be referenced for field structure in the multi-row form.
- `formSchema` (zod) in `add-transaction-dialog.tsx`: Defines validation rules per transaction type — reuse or mirror for row-level validation in bulk entry and CSV import
- `TransactionHistory` (`src/components/transaction-history.tsx`): shadcn Table with TypeBadge — the import preview table can follow the same column structure (date, ticker, type, qty, price, fees, currency, notes)
- `TickerSearchInput` (`src/components/ticker-search-input.tsx`): Used for live ticker search in single-add form — bulk entry rows for BUY/SELL will need ticker input; inline search in a table row may need a simplified or dropdown variant
- `POST /api/depots/[id]/transactions` (`src/app/api/depots/[id]/transactions/route.ts`): Existing single-transaction create endpoint — a new bulk endpoint (array body) will be needed for multi-row submit and CSV import batch

### Established Patterns
- Form validation: react-hook-form + zod v4 with `.superRefine()` for cross-field rules — same approach for row validation
- API: Next.js Route Handlers with zod schema parsing + auth check + prisma write — same pattern for bulk endpoint
- shadcn/ui: Table, Dialog, Button, Badge, Input, Select — all in use, no new UI library needed

### Integration Points
- `src/app/(app)/depots/[id]/page.tsx`: Depot detail page (RSC) — import/export buttons and bulk entry trigger will be added here or in a client component it renders
- `src/components/depot-holdings-section.tsx` or `transaction-history.tsx`: The export/import buttons live near the transaction history table

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 13-bulk-data-entry-and-csv*
*Context gathered: 2026-02-28*
