---
phase: 11-display-enhancements
verified_by: orchestrator
status: human_needed
updated: 2026-02-28
---

# Phase 11: Display Enhancements — Verification

## Goal
Holdings, watchlist, and DCF pages show richer data displays — trend sparklines and sensitivity table — without any new API or schema work

## Automated Checks

### Build
- [x] `npm run build` passes with no TypeScript errors (verified after each plan)

### Code Artifacts
- [x] `src/components/price-sparkline.tsx` exists; exports `PriceSparkline` and `SparklinePoint`
- [x] `src/components/holdings-table.tsx` — `HoldingRow.sparklineData: Array<{close: number}>` present; Trend column header + cells; CASH row dash
- [x] `src/app/(app)/depots/[id]/page.tsx` — PriceCache batch query with `.toNumber()` serialization; sparklineData in holdingsDisplay
- [x] `src/components/watchlist-table.tsx` — `WatchlistRow.sparklineData` present; Trend column; colSpan updated 7→8
- [x] `src/app/(app)/watchlist/page.tsx` — PriceCache batch query in Promise.all; sparklineMap building
- [x] `src/components/dcf-calculator.tsx` — `generateAxis` module-level function; `sensitivityMatrix` useMemo; 5×5 table JSX; `formatCurrency` uses toLocaleString("de-DE")

### Requirements
- [x] DISP-01 — Holdings table sparklines (marked complete in REQUIREMENTS.md)
- [x] DISP-02 — Watchlist table sparklines (marked complete in REQUIREMENTS.md)
- [x] DISP-03 — DCF sensitivity table (marked complete in REQUIREMENTS.md)

### Must-Haves (code-level verification)
- [x] DISP-01: PriceSparkline green when last >= first close, red when down
- [x] DISP-01: Empty sparklineData array renders — (muted foreground)
- [x] DISP-01: Trend column `hidden sm:table-cell` — hidden on mobile
- [x] DISP-01: CASH row has matching `hidden sm:table-cell` dash — no column count mismatch
- [x] DISP-01: Depot RSC page fetches 30-day PriceCache with `orderBy date asc`
- [x] DISP-02: Same sparkline pattern in watchlist table
- [x] DISP-02: Empty state colSpan updated 7→8
- [x] DISP-02: add-to-watchlist-dialog provides `sparklineData: []` for new entries
- [x] DISP-03: generateAxis centers on user's rates ±2 steps at 1% per step
- [x] DISP-03: Growth rate clamped to `Math.max(0, value)` — no negative rates
- [x] DISP-03: isDcfError cells render — (invalid Gordon Growth Model)
- [x] DISP-03: Current scenario cell highlighted with `ring-1 ring-inset ring-foreground/30`
- [x] DISP-03: Table hidden with note when `baseFcf == null`
- [x] DISP-03: overflow-x-auto wrapper for mobile scrolling
- [x] DISP-03: `formatCurrency` uses `toLocaleString("de-DE")` with thousand separators
- [x] DISP-03: `tabular-nums` on ResultColumn numeric values

## Human Verification Required

All automated checks passed. The following items require manual browser testing to confirm the visual experience matches intent:

1. **Holdings table sparklines** — Navigate to `/depots/{id}` (a depot with holdings that have 30-day PriceCache entries). Verify:
   - Trend column visible on desktop (≥640px), hidden on mobile
   - Sparklines render green or red lines (not blank/broken)
   - CASH row shows — in the Trend column
   - Tickers with no PriceCache history show — in the Trend column

2. **Watchlist table sparklines** — Navigate to `/watchlist`. Verify:
   - Trend column visible on desktop, hidden on mobile
   - Sparklines render for tickers with price history
   - Empty filter state (when filter matches nothing) spans full 8 columns correctly

3. **DCF sensitivity table** — Navigate to `/dcf/{ticker}` for a ticker with FCF data. Verify:
   - 5×5 table appears below the dual-column results
   - Header row: `g\r | 8% | 9% | 10% | 11% | 12%` (approximately, based on saved rates)
   - Cells show intrinsic value on top line, margin % on second line (smaller, muted)
   - Green cells = undervalued vs current price; red cells = overvalued
   - Cell at user's exact rates has subtle ring highlight
   - Cells where growth rate ≥ discount rate show —
   - Table scrolls horizontally on narrow viewport without breaking layout

4. **Number formatting** — On the DCF page, verify large FCF/intrinsic values use thousand separators (e.g., "1.234,56 EUR" in de-DE format)

5. **No-FCF state** — Navigate to `/dcf` (no ticker) or a ticker with no FCF data. Verify "Sensitivity table requires FCF data." note appears instead of table.

---

"approved" → phase complete | Describe issues → gap closure
