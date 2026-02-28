---
phase: 13-bulk-data-entry-and-csv
plan: 02
subsystem: api, ui
tags: [react-hook-form, useFieldArray, prisma, bulk-insert, zod, nextjs]

requires:
  - phase: "13-bulk-data-entry-and-csv/13-01"
    provides: "depot-page-client with depotName prop, TransactionHistory structure"

provides:
  - "POST /api/depots/[id]/transactions/bulk — atomic prisma.$transaction bulk insert, max 500 rows"
  - "BulkTransactionForm Dialog — useFieldArray multi-row form with per-row validation and conditional fields"
  - "Bulk Entry button in Transaction History header, visible to canWrite users"

affects: ["13-bulk-data-entry-and-csv/13-03"]

tech-stack:
  added: []
  patterns:
    - "useFieldArray pattern: z.object({ rows: z.array(rowSchema) }) with useFieldArray({ name: 'rows' })"
    - "Bulk API: prisma.$transaction([...creates]) for atomic multi-row write"
    - "BulkTransactionForm: Dialog wrapper with spreadsheet-style grid layout"

key-files:
  created:
    - src/app/api/depots/[id]/transactions/bulk/route.ts
    - src/components/bulk-transaction-form.tsx
  modified:
    - src/components/depot-page-client.tsx

key-decisions:
  - "Plain Input for ticker in bulk rows (not TickerSearchInput) — users know tickers in bulk entry context"
  - "Max 20 rows per form submission — beyond that, use CSV import"
  - "Max 500 rows per API request — hard limit via zod"
  - "Repeat-entry UX: form resets to 3 blank rows after successful submit, dialog stays open"
  - "fees included in DIVIDEND payload (API accepts it per schema)"

patterns-established:
  - "Bulk API route mirrors single-row route: same canWrite check, same serializeRow, same Stock upsert, same zod schema"

requirements-completed:
  - TXN-04

duration: 8min
completed: 2026-02-28
---

# Phase 13-02: Bulk Transaction Form Summary

**Multi-row bulk entry form with useFieldArray (3-20 rows), backed by atomic prisma.$transaction bulk API endpoint**

## Performance

- **Duration:** 8 min
- **Completed:** 2026-02-28
- **Tasks:** 2
- **Files modified:** 3 (2 created, 1 modified)

## Accomplishments
- `POST /api/depots/[id]/transactions/bulk` route: validates array with BulkCreateSchema (max 500), upserts Stock FKs in parallel, writes all rows atomically via `prisma.$transaction()`
- `BulkTransactionForm` component: Dialog trigger, useFieldArray rows, spreadsheet grid layout with column headers, per-row error display, Add Row / remove row controls, repeat-entry reset
- "Bulk Entry" button added to Transaction History section header (canWrite guard)
- Conditional field logic per row: BUY/SELL (ticker+qty+price+fees), DIVIDEND (ticker+amount+fees), CASH (amount only)

## Task Commits

1. **Task 1: Create bulk API endpoint** - `64725e3` (feat)
2. **Task 2: Create BulkTransactionForm + wire into DepotPageClient** - `f5361fc` (feat)

## Files Created/Modified
- `src/app/api/depots/[id]/transactions/bulk/route.ts` — Bulk POST endpoint with BulkCreateSchema, canWrite auth, prisma.$transaction
- `src/components/bulk-transaction-form.tsx` — Dialog component with useFieldArray, per-row validation, conditional fields
- `src/components/depot-page-client.tsx` — Added BulkTransactionForm import and render in Transaction History header

## Decisions Made
- Ticker field uses plain `<Input>` (not TickerSearchInput) in bulk rows — acceptable for bulk entry where users know their tickers; saves z-index complexity
- `fees` included in DIVIDEND rows payload (API accepts it; defaults to 0)
- 20-row form limit before recommending CSV import

## Deviations from Plan
None — plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Bulk API endpoint available at `/api/depots/[id]/transactions/bulk` — ready for CSV import dialog to use (Plan 13-03)
- BulkTransactionForm wired and functional
- depot-page-client already imports CsvImportDialog slot reserved (Plan 13-03 adds it)

---
*Phase: 13-bulk-data-entry-and-csv*
*Completed: 2026-02-28*
