---
created: 2026-03-11T21:37:25.939Z
title: Enhance watchlist with value investing columns
area: ui
files:
  - src/components/watchlist-table.tsx
---

## Problem

The watchlist currently lacks key columns that a value investor needs for quick screening and tracking. Missing fields include:

- **Target Price** — user-defined fair value estimate to compare against current price
- **Notes** — free-text field for thesis, catalysts, or reminders per stock
- **Margin of Safety** — computed from target vs current price (e.g., % upside/downside)
- **Sector/Industry** — for portfolio diversification awareness
- **Dividend Yield** — income screening at a glance
- **P/E Ratio** — basic valuation metric visible in the list

Without these, the watchlist is just a price tracker rather than an actionable investment tool.

## Solution

1. Add `targetPrice` and `notes` fields to the watchlist data model (database schema + API)
2. Add new columns to the watchlist table component with inline editing for target/notes
3. Compute margin of safety as `(targetPrice - currentPrice) / targetPrice * 100`
4. Pull sector, dividend yield, and P/E from existing stock data if available
5. Allow column visibility toggling so users can show/hide columns to taste
6. Consider a compact vs expanded view mode for the table
