---
created: 2026-03-04T21:54:46.740Z
title: Fix DCF table adding extra columns when changing discount rate
area: ui
files:
  - src/app/(app)/dcf/page.tsx
---

## Problem

In the DCF (Discounted Cash Flow) table, whenever the user changes the terminal value or discount rate input, an extra column with a header gets appended to the table. The table keeps growing with duplicate/extra columns on each input change instead of updating in place. This is likely a state management or key/rendering issue — the column array is being appended to rather than replaced, or React is not properly reconciling the table columns on re-render.

## Solution

Debug the DCF table component to find why columns accumulate on input changes. Likely causes:
1. Column definition array is being mutated/pushed to instead of replaced
2. A `useEffect` or state update is appending columns without clearing previous ones
3. Missing or incorrect dependency array causing stale closures that accumulate state

Fix by ensuring the column definitions are recomputed cleanly (not appended) when discount rate or terminal value changes.
