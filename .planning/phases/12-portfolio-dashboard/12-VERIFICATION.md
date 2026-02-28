---
phase: 12-portfolio-dashboard
verified_by: orchestrator
status: human_needed
updated: 2026-02-28
---

# Phase 12: Portfolio Dashboard — Verification

## Goal
Users have a single "morning check" screen showing total portfolio value, P&L, and allocation across all owned depots, with per-depot sparklines

## Automated Checks

### Build
- [x] `npm run build` passes with no TypeScript errors (verified after each plan)

### Code Artifacts
- [x] `src/components/portfolio-kpi-cards.tsx` exists; exports `PortfolioKpiCards` and `CurrencyGroupSummary`
- [x] `src/components/market-value-sparkline.tsx` exists; exports `MarketValueSparkline`; `"use client"`; `dataKey="marketValue"`
- [x] `src/components/portfolio-allocation-chart.tsx` exists; exports `PortfolioAllocationChart` and `AllocationEntry`; `"use client"`; `innerRadius={65}` (donut)
- [x] `src/components/depot-card.tsx` — `marketValue?`, `pnlPct?`, `sparklineData?` optional props present; `MarketValueSparkline` imported and rendered conditionally
- [x] `src/app/(app)/dashboard/page.tsx` — `ownerId: session.user.id` (no OR clause); no `take:` limit; `computePerformanceTimeline` called in `Promise.all`; `byCurrencyMap` currency grouping; `currencyGroups` aggregation; `allocationsByCurrency`; `depotSummaryMap` for DepotCard props

### Requirements
- [x] DASH-01 — Dashboard total market value + P&L (marked complete in REQUIREMENTS.md)
- [x] DASH-02 — Allocation chart (marked complete in REQUIREMENTS.md)
- [x] DASH-03 — Depot card 30-day market value sparklines (marked complete in REQUIREMENTS.md)
- [x] DASH-04 — Multi-currency separate totals (marked complete in REQUIREMENTS.md)

### Must-Haves (code-level verification)

**DASH-01 / DASH-04:**
- [x] Dashboard aggregates only `ownerId: session.user.id` depots — no OR clause that would include shared depots
- [x] Aggregation groups by `depot.currency` — EUR and USD depots never summed together
- [x] KPI cards row: Total Market Value, Total P&L (absolute), Total Return % per currency group
- [x] Colors: P&L and Return green when positive, red when negative (matches `DepotKpiCards` pattern)
- [x] `currencyGroups.length > 0` guard — Portfolio Summary hidden when user has no depots
- [x] Empty depot (no BUY/SELL transactions): `computePerformanceTimeline` returns `[]` → `lastPoint=null` → 0 values displayed
- [x] Multi-currency label: "{CURRENCY} Portfolio" sub-label shown only when `currencyGroups.length > 1`

**DASH-02:**
- [x] `PortfolioAllocationChart` renders per-currency-group (one chart per group in `currencyGroups` loop)
- [x] `AllocationEntry.value` uses raw market value — recharts computes percent from total automatically
- [x] `label={({ name, percent }) => \`${name} ${(percent*100).toFixed(0)}%\`}` — depot name + % inline
- [x] `labelLine={false}` — no connecting lines (cleaner on narrow screens)
- [x] `innerRadius={65}` + `outerRadius={100}` — donut shape confirmed
- [x] Returns `null` when all values are 0 — graceful degradation

**DASH-03:**
- [x] `sparklineData: dt.chartPoints` from 30-day `computePerformanceTimeline` window
- [x] `DepotCard` renders `MarketValueSparkline` when `sparklineData.length > 0`
- [x] Empty depot (empty sparklineData `[]`): sparkline area hidden; "—" shown for `marketValue` and `pnlPct`
- [x] Sparkline green when `last.marketValue >= first.marketValue`, red when down
- [x] `isAnimationActive={false}` — no flash on re-render

## Human Verification Required

All automated checks passed. The following items require manual browser testing to confirm the visual experience matches intent:

1. **Portfolio Summary section** — Navigate to `/dashboard` with at least one depot containing holdings. Verify:
   - "Portfolio Summary" section appears above "My Depots"
   - KPI cards row: Total Market Value, Total P&L (e.g., "+€1,234.56"), Total Return % (e.g., "+5.23%")
   - Positive P&L shows green; negative shows red
   - Allocation donut chart appears below KPI cards with colored slices
   - Each slice labeled with depot name and percentage (e.g., "Main Depot 62%")
   - Legend below chart shows depot names with color swatches

2. **Multi-currency portfolios** — If you have both EUR and USD depots:
   - Two separate "Portfolio Summary" blocks appear
   - First labeled "EUR Portfolio", second "USD Portfolio"
   - Each has its own KPI row and donut chart
   - Totals are NOT mixed (EUR market value does not include USD depots)

3. **Depot card enhancements** — In the "My Depots" grid:
   - Each depot card shows market value and P&L % below the currency/transaction count row
   - A 30-day market value sparkline appears at bottom of card (green or red)
   - Empty depot (no transactions): shows "—" for both market value and P&L %; no sparkline area

4. **Empty state** — User with no depots:
   - Portfolio Summary section is hidden (not shown at all)
   - "My Depots" shows "No depots yet. Create your first one."

5. **Single-depot portfolio** — User with one depot:
   - Donut chart shows 100% single slice
   - No "{CURRENCY} Portfolio" sub-label above KPI cards (only shown when multiple currencies)

---

"approved" → phase complete | Describe issues → gap closure
