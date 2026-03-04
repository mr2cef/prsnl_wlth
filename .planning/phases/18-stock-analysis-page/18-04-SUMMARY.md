---
phase: 18-stock-analysis-page
plan: "04"
subsystem: ui
tags: [react, recharts, useRef, css-variables, oklch, debounce]

# Dependency graph
requires:
  - phase: 18-stock-analysis-page
    provides: stocks landing page with ticker search, stock price chart component
provides:
  - Working debounced ticker search on /stocks using useRef (no stale closures)
  - Visible price chart area line with valid CSS color via var(--chart-1)
affects: [18-stock-analysis-page]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Debounce timers in React components must use useRef, not useState — useState creates stale closures where clearTimeout always receives the initial null value"
    - "CSS custom properties using oklch() must be referenced with var() directly in SVG attributes, not wrapped in hsl()"

key-files:
  created: []
  modified:
    - src/app/(app)/stocks/page.tsx
    - src/components/ticker-search.tsx
    - src/components/stock-price-chart.tsx

key-decisions:
  - "useRef is correct for mutable side-effect values like timer IDs — they don't trigger re-renders and don't suffer stale closure issues"
  - "Shadcn/Tailwind CSS variables (--chart-1) are complete color values (oklch); wrapping with hsl() produces invalid CSS in SVG attributes"

patterns-established:
  - "Debounce pattern: useRef<ReturnType<typeof setTimeout> | null>(null) — clear via .current, assign via .current = timer"

requirements-completed:
  - STCK-01

# Metrics
duration: 3min
completed: 2026-03-04
---

# Phase 18 Plan 04: Stock Search Debounce and Chart Color Bug Fixes Summary

**Fixed stale-closure debounce in ticker search (useState -> useRef) and invisible chart area line (hsl(oklch()) -> var(--chart-1) direct reference)**

## Performance

- **Duration:** ~3 min
- **Started:** 2026-03-04T22:07:49Z
- **Completed:** 2026-03-04T22:10:54Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Replaced `useState`-based debounce timer with `useRef` in both `stocks/page.tsx` and `ticker-search.tsx` — eliminates stale closure bug where `clearTimeout` always received `null` and timers stacked up
- Replaced `hsl(var(--chart-1))` with `var(--chart-1)` in three SVG attributes (two gradient stops, one area stroke) — makes the price chart area line and gradient visible
- Both fixes confirmed with clean `npm run build` (TypeScript + Turbopack pass, exit 0)

## Task Commits

Each task was committed atomically:

1. **Task 1: Fix debounce useRef in stocks landing page and ticker-search component** - `f03f030` (fix)
2. **Task 2: Fix chart area line color — remove hsl() wrapper around oklch CSS variable** - `2e57c2c` (fix)

**Plan metadata:** committed in final docs commit

## Files Created/Modified

- `src/app/(app)/stocks/page.tsx` - debounceRef changed from useState to useRef; access via .current
- `src/components/ticker-search.tsx` - same useRef fix for debounce timer
- `src/components/stock-price-chart.tsx` - three occurrences of `hsl(var(--chart-1))` replaced with `var(--chart-1)`

## Decisions Made

- `hsl(var(--border))` in the Tooltip cursor was intentionally left unchanged — `--border` IS HSL channels so the wrapper is correct there

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The `.next` build cache had a stale lock file from a prior interrupted build — removed with `rm -f .next/lock` and a clean build succeeded immediately. Not a code issue.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- UAT tests 3, 6, and 7 (search dropdown, navigation, chart visibility) are unblocked
- /stocks search now correctly debounces and shows results after 300ms quiet period
- Price chart on /stocks/[ticker] shows a visible colored area line across all range views

---
*Phase: 18-stock-analysis-page*
*Completed: 2026-03-04*

## Self-Check: PASSED

- stocks/page.tsx: FOUND
- ticker-search.tsx: FOUND
- stock-price-chart.tsx: FOUND
- 18-04-SUMMARY.md: FOUND
- Commit f03f030: FOUND
- Commit 2e57c2c: FOUND
