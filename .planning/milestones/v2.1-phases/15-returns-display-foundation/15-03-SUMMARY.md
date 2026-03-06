---
phase: 15-returns-display-foundation
plan: 03
status: complete
started: "2026-03-01"
completed: "2026-03-01"
---

# Plan 15-03: Polish Items — Summary

## What Was Built
1. Hidden bulk entry and CSV import buttons on mobile (< 640px) using `hidden sm:flex`.
2. Added thousand separator formatting to numeric input fields in bulk transaction form (quantity, price, amount, fees). Format on blur, strip on focus.
3. Added visual distinction for non-owned depots: blue left border for public, amber for shared.
4. Deleted dead code: `src/components/watchlist-actions.tsx` (exported but never imported).
5. Added database migration setup docs to README.md.
6. Migrated depot-card.tsx to use shared format.ts formatters.

## Key Decisions
- Used `hidden sm:flex` for mobile hiding (Tailwind convention, 640px breakpoint)
- Input formatting: type="text" with inputMode="decimal" instead of type="number" (number inputs reject commas)
- Border-l-4 with 50% opacity for subtle visual distinction that doesn't overwhelm
- Blue for public depots, amber for shared — intuitive color associations

## Key Files

### Modified
- `src/components/depot-page-client.tsx` — hidden sm:flex on bulk buttons
- `src/components/bulk-transaction-form.tsx` — thousand separator formatting on inputs
- `src/components/depot-card.tsx` — visual distinction + shared formatters
- `README.md` — database migration docs

### Deleted
- `src/components/watchlist-actions.tsx` — dead code

## Self-Check: PASSED
- [x] Bulk buttons hidden on mobile
- [x] Number inputs show thousand separators on blur
- [x] Public non-owned depots have blue left border
- [x] Shared non-owned depots have amber left border
- [x] watchlist-actions.tsx deleted
- [x] README has migration docs
- [x] Build passes
- [x] All tests pass
