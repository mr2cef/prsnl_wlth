---
created: 2026-02-28T00:00:00Z
title: Performance graph should subtract cash from market value line
area: ui
files:
  - src/components/depot-performance-chart.tsx
  - src/components/depot-performance-section.tsx
  - src/lib/performance.ts
---

## Problem

The depot performance graph's "market value" line currently includes cash held in the depot. This inflates the apparent portfolio value — a large cash deposit looks like investment growth, and cash sitting idle looks like portfolio performance.

The graph should subtract cash from the market value so the line only reflects the value of stock holdings. Cash is a separate concept and should not be mixed into the performance curve.

## Solution

In `src/lib/performance.ts` (or wherever `marketValue` is computed per chart point), subtract the cash balance at each point in time from the `marketValue` series. The cash component is already tracked via CASH_IN / CASH_OUT / DIVIDEND transactions, so it can be derived from the transaction log up to each date.

Cross-reference with the related todo (portfolio-graph-dynamic-y-axis-and-cash-area) which may handle the cash area display — coordinate so cash is shown separately as the background area, not included in the market value line.
