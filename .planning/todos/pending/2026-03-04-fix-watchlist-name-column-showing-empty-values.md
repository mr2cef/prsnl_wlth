---
created: 2026-03-04T21:51:05.325Z
title: Fix watchlist Name column showing empty values
area: ui
files:
  - src/components/watchlist-table.tsx
---

## Problem

In the watchlist view, the "Name" column is always empty for all entries. The component is likely displaying the wrong field from the stock data — e.g., referencing a property that doesn't exist or is named differently in the data model (could be `name` vs `companyName` vs `longName` or similar mismatch).

## Solution

Investigate the watchlist table component to identify which field is being used for the Name column. Compare it against the actual data shape returned by the API or database query. Fix the field reference so the correct stock/company name is displayed.
