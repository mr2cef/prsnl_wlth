---
phase: 16-performance-graph
status: passed
verified: 2026-03-01
requirements_verified: [PERF-01, PERF-02, PERF-03]
requirements_total: 3
requirements_passed: 3
---

# Phase 16: Performance Graph — Verification Report

## Goal
Users see an accurate, readable performance graph where the Y-axis zooms to the relevant range, idle cash is visible as a gray area, and the market value line represents true depot value including cash.

## Requirements Verification

### PERF-01: Dynamic Y-axis scaling
**Status: PASSED**

Evidence:
- `src/components/depot-performance-chart.tsx` line 96-108: `useMemo` computes explicit `yDomain` from data min/max with 10% padding
- `YAxis` receives `domain={yDomain}` on line 141 — no fixed 0 baseline
- Domain calculation: `yMin - padding` to `yMax + padding*0.5`, clamped at 0 minimum
- Padding is 10% of the data range, ensuring the chart zooms to the relevant values

### PERF-02: Gray cash area showing idle cash balance
**Status: PASSED**

Evidence:
- `src/lib/performance.ts` lines 169-211: Cash balance tracked across all 5 transaction types (CASH_IN, CASH_OUT, BUY, SELL, DIVIDEND)
- `src/lib/performance.ts` line 237: Cash clamped >= 0 for chart rendering
- `src/components/depot-performance-chart.tsx` line 112: `hasCash = data.some(p => p.cashBalance > 0)` conditional
- `src/components/depot-performance-chart.tsx` lines 172-180: Gray cash Area with `fill="rgba(120, 120, 120, 0.30)"` rendered only when `hasCash` is true
- Cash area uses `stackId="depot"` for proper stacking with stock holdings

### PERF-03: Market value line includes cash balance (total depot value)
**Status: PASSED**

Evidence:
- `src/lib/performance.ts` line 243: `totalDepotValue: marketValue.plus(clampedCash).toNumber()` — sum of stock holdings + cash
- `src/components/depot-performance-chart.tsx` line 198-204: Bold `Line` with `dataKey="totalDepotValue"` and `strokeWidth={2}`
- `src/components/depot-kpi-cards.tsx` line 20: KPI cards use `last.totalDepotValue` for "Market Value" display
- `src/components/market-value-sparkline.tsx` lines 13-14: Sparkline uses `totalDepotValue`
- `src/app/(app)/dashboard/page.tsx` lines 75, 93, 103: Dashboard aggregation uses `totalDepotValue`

## Must-Haves Verification

| Must-Have | Status |
|-----------|--------|
| ChartPoint includes cashBalance and totalDepotValue fields | PASSED |
| computePerformanceTimeline tracks running cash balance across all transaction types | PASSED |
| Market value KPI and dashboard totals use totalDepotValue (stock + cash) | PASSED |
| All consumers of old marketValue/totalReturn fields compile without errors | PASSED |
| Y-axis scales dynamically to visible data range with ~10% padding | PASSED |
| Gray cash area visible when depot has cash balance | PASSED |
| Cash area hidden when depot has zero cash throughout history | PASSED |
| Bold line at top represents total depot value (holdings + cash) | PASSED |
| Tooltip shows Total Value, Stock Holdings, Cash, Invested, and Gain/Loss | PASSED |
| Green/red gap between invested capital and total depot value shows gain/loss | PASSED |

## TypeScript Compilation
`npx tsc --noEmit` returns 0 errors.

## No Old Field References
No references to `ChartPoint.marketValue` or `ChartPoint.totalReturn` remain in the codebase. The only `marketValue` references are DepotCard's own prop (unrelated to ChartPoint) and `totalMarketValue` local variable in dashboard (correctly reads from `totalDepotValue`).

## Score
**3/3 requirements verified (100%)**

## Human Verification Items
The following items require visual verification by running the app:
1. Performance chart renders with dynamic Y-axis when viewing a depot with transactions
2. Gray cash area appears for depots with CASH_IN transactions
3. Tooltip shows all 5 fields with correct formatting
4. Time preset switching rescales Y-axis properly
