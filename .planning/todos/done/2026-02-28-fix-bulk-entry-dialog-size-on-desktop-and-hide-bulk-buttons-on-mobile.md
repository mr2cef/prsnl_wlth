---
created: 2026-02-28T22:40:42.134Z
title: Fix bulk entry dialog size on desktop and hide bulk buttons on mobile
area: ui
files:
  - src/components/bulk-transaction-form.tsx
  - src/components/csv-import-dialog.tsx
  - src/components/depot-page-client.tsx
---

## Problem

Two issues with the bulk data entry UI introduced in Phase 13:

1. **Dialog too small on desktop** — the Bulk Entry popup (BulkTransactionForm dialog) renders at default dialog width, which is too narrow for the multi-row spreadsheet form on desktop. The 8-column row layout (type, ticker, date, quantity, price, fees, currency, notes) is cramped.

2. **Bulk buttons should be hidden on mobile** — the Bulk Entry button and Import CSV button in the Transaction History header should not be shown on mobile. These features (multi-row form, CSV file upload) are not usable on small screens. The buttons should use `hidden sm:flex` or equivalent to suppress them on mobile viewports.

## Solution

- **Dialog width**: Add `sm:max-w-4xl` or `sm:max-w-5xl` to the `DialogContent` in `bulk-transaction-form.tsx` and `csv-import-dialog.tsx` to give the form room to breathe on desktop.
- **Hide buttons on mobile**: In `depot-page-client.tsx` (or wherever Bulk Entry / Import CSV buttons are rendered in the Transaction History header), wrap or apply `hidden sm:flex`/`hidden sm:inline-flex` to suppress them below `sm` breakpoint (640px).
