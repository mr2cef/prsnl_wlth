---
phase: 13-bulk-data-entry-and-csv
plan: 03
subsystem: ui
tags: [papaparse, csv, import, preview, duplicate-detection, nextjs, react]

requires:
  - phase: "13-bulk-data-entry-and-csv/13-02"
    provides: "POST /api/depots/[id]/transactions/bulk endpoint for atomic batch write"
  - phase: "13-bulk-data-entry-and-csv/13-01"
    provides: "CSV export column format (round-trip compatibility)"

provides:
  - "CsvImportDialog component: file select → papaparse parse → preview table with badges → confirm import"
  - "Client-side duplicate detection via GET /api/depots/{id}/transactions + composite key comparison"
  - "Per-row validation with inline error messages in preview table"
  - "Import CSV button in Transaction History header (canWrite guard)"

affects: []

tech-stack:
  added:
    - papaparse ^5.x (CSV parsing)
    - "@types/papaparse ^5.x (TypeScript types)"
  patterns:
    - "papaparse: Papa.parse(file, { header: true, skipEmptyLines: true, transformHeader: h => h.toLowerCase().trim() })"
    - "Multi-step dialog: upload → preview → importing → done states"
    - "Duplicate detection: composite key (date + type + ticker + price + quantity) with float tolerance"

key-files:
  created:
    - src/components/csv-import-dialog.tsx
  modified:
    - src/components/depot-page-client.tsx

key-decisions:
  - "transformHeader: lowercase + trim — handles user-modified CSV headers and BOM variations"
  - "Duplicate detection float tolerance: price ±0.0001, quantity ±0.000001 — handles float serialization rounding"
  - "Non-fatal duplicate detection: if GET /api fails, proceed without duplicate checking rather than blocking import"
  - "File input value reset to '' after parsing — allows re-selecting the same file"

patterns-established:
  - "Multi-step Dialog: step state ('upload' | 'preview' | 'importing' | 'done') controls what's shown"
  - "Preview row: { index, raw, errors[], isDuplicate, willImport } — computed once on parse"
  - "Confirm only sends willImport rows to bulk endpoint"

requirements-completed:
  - TXN-06

duration: 7min
completed: 2026-02-28
---

# Phase 13-03: CSV Import Dialog Summary

**CSV import dialog with papaparse parsing, per-row validation preview, duplicate detection, and bulk API confirm flow**

## Performance

- **Duration:** 7 min
- **Completed:** 2026-02-28
- **Tasks:** 2
- **Files modified:** 2 (1 created, 1 modified)

## Accomplishments
- papaparse installed and configured with `header: true`, `skipEmptyLines: true`, `transformHeader: lowercase`
- `CsvImportDialog` multi-step dialog: upload → preview table → confirm import → success
- Preview table: OK/Invalid/Duplicate badges per row; invalid rows show error text inline; row backgrounds tinted by status
- Duplicate detection: fetches existing transactions from GET endpoint, compares on `(date, type, ticker, price, quantity)` with float tolerance
- Confirm Import button only enabled when validCount > 0; skips invalid/duplicate rows
- "Import CSV" button added to Transaction History header alongside "Bulk Entry"

## Task Commits

1. **Task 1: Install papaparse** - `1249809` (feat)
2. **Task 2: CsvImportDialog + wire into DepotPageClient** - `60a5b15` (feat)

## Files Created/Modified
- `src/components/csv-import-dialog.tsx` — CsvImportDialog with 4-step flow, papaparse parsing, validation, duplicate check
- `src/components/depot-page-client.tsx` — Added CsvImportDialog import and render alongside BulkTransactionForm

## Decisions Made
- Non-fatal duplicate detection: network failure in GET fetch is swallowed, import proceeds without duplicate checking (rather than blocking the user)
- Float tolerance for duplicate detection accounts for Decimal serialization differences
- "Choose Different File" button returns to upload step and resets state completely

## Deviations from Plan
None — plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
Phase 13 complete — all 3 requirements fulfilled:
- TXN-04: Multi-row bulk entry form ✓
- TXN-05: CSV export ✓
- TXN-06: CSV import with preview and duplicate detection ✓

Ready for phase verification.

---
*Phase: 13-bulk-data-entry-and-csv*
*Completed: 2026-02-28*
