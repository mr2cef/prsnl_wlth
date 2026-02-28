---
status: complete
phase: 10-foundation-fixes
source: 10-01-SUMMARY.md, 10-02-SUMMARY.md, 10-03-SUMMARY.md
started: 2026-02-28T12:00:00Z
updated: 2026-02-28T13:00:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Mobile navigation — no bottom tab bar
expected: On mobile (narrow viewport), only the hamburger menu icon is visible in the top bar. No bottom tab bar appears on any page. Tapping the hamburger opens a slide-out sheet with all nav items.
result: pass

### 2. Frosted glass top bar and border accent nav
expected: On mobile, the top bar has a frosted glass effect (semi-transparent with blur). In the sidebar/sheet, the active nav item has a colored left border accent.
result: pass

### 3. Ticker links to DCF page
expected: In the holdings table, clicking a stock ticker navigates to /dcf/[ticker]. In the watchlist table, clicking a ticker also navigates to the DCF page for that stock.
result: pass

### 4. Transaction edit via action menu
expected: Each transaction row shows a three-dot (⋮) menu on the right. Clicking "Edit" opens a dialog pre-filled with the transaction's current values. Type and ticker are locked (read-only). Changing date/quantity/price/fees/notes and saving updates the transaction.
result: pass

### 5. Transaction delete with confirmation
expected: In the three-dot menu, clicking "Delete" opens a confirmation dialog ("Are you sure?") with Cancel and a red Delete button. Confirming deletes the transaction and it disappears from the list.
result: pass

### 6. Quick-add repeat mode
expected: After adding a transaction, the dialog stays open with type/ticker/currency/date pre-filled and numeric fields (quantity, price, fees) cleared — ready for the next entry. A brief green flash confirms the previous add.
result: pass

### 7. Watchlist "In Depot" badge
expected: On the watchlist page, any stock that you also hold in a depot shows an "In Depot" badge next to the ticker name.
result: pass

### 8. Dividend calendar native currency
expected: Each row in the dividend calendar shows the dividend amount in the stock's native currency (e.g., "USD 1.20" for a US stock), not the depot's currency.
result: pass

### 9. Valuation data loads for new stock
expected: After adding a BUY transaction for a stock not previously held, the holdings table shows valuation data (P/E, P/B, EV/EBITDA) without needing a manual page refresh. Data may take a few seconds to appear via polling.
result: pass
reported: "nope the scorecards arent refreshed. also when deleting or editing a transaction nothing is refreshed"
severity: major
resolution: Introduced DepotPageClient wrapper with shared refreshKey counter — all mutations now trigger re-fetch across all sibling sections (commit 0d07169)

### 10. Tabular-nums on financial columns
expected: Numeric columns in the holdings table, watchlist table, and transaction history are visually aligned (tabular number formatting). KPI card values on the depot page appear in a larger font size.
result: pass

## Summary

total: 10
passed: 10
issues: 0
pending: 0
skipped: 0

## Gaps

- truth: "After adding a BUY transaction for a new stock, valuations load without manual refresh; editing/deleting a transaction refreshes the UI"
  status: fixed
  reason: "User reported: nope the scorecards arent refreshed. also when deleting or editing a transaction nothing is refreshed"
  severity: major
  test: 9
  root_cause: "AddTransactionDialog called router.refresh() directly, racing with parent's onAdded callback which also called router.refresh(). Edit mode had no callback — called router.refresh() internally with no parent coordination."
  artifacts:
    - path: "src/components/add-transaction-dialog.tsx"
      issue: "Duplicate router.refresh() racing with parent callback; edit mode missing onEdited callback"
    - path: "src/components/transaction-history.tsx"
      issue: "Edit dialog not passing onEdited callback"
  missing:
    - "Remove router.refresh() from AddTransactionDialog — let parents handle refresh via onAdded/onEdited"
    - "Add onEdited callback prop, TransactionHistory passes () => router.refresh()"
  debug_session: ""
  fix_commit: "407dbf1"
