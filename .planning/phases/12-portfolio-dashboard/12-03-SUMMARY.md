---
phase: 12-portfolio-dashboard
plan: 03
subsystem: ui
tags: [recharts, piechart, donut, portfolio, allocation]

requires:
  - phase: 12-portfolio-dashboard
    plan: 12-01
    provides: byCurrencyMap, depotSummaryMap, currencyGroups in dashboard RSC
  - phase: 12-portfolio-dashboard
    plan: 12-02
    provides: DepotCard with marketValue/pnlPct/sparklineData props
provides:
  - PortfolioAllocationChart donut chart component (per-currency-group)
  - allocationsByCurrency: Map<currency, AllocationEntry[]>
  - Complete dashboard page: KPI cards + allocation donut + sparklined depot cards
affects: 13-bulk-data-entry-and-csv

tech-stack:
  added: []
  patterns:
    - "PieChart donut: innerRadius={65} outerRadius={100} with paddingAngle={2}"
    - "Cell[] with hsl(var(--chart-N)) CSS variables for consistent theming"
    - "label prop on Pie renders depot name + percent inline on slice"

key-files:
  created:
    - src/components/portfolio-allocation-chart.tsx
  modified:
    - src/app/(app)/dashboard/page.tsx

key-decisions:
  - "Donut chosen over horizontal bar — suits 2-5 depots, cleaner at-a-glance for morning check"
  - "labelLine={false} — prevents overflow on narrow screens; Legend provides depot name reference"
  - "label shows name + percent inline (e.g. 'Main Depot 62%') as user specified"
  - "AllocationEntry.value uses raw market value — recharts computes percent from total automatically"
  - "Returns null (not empty chart) when all depot values are 0 — graceful degradation"

patterns-established:
  - "AllocationEntry: {name, value} interface for recharts Pie data input"
  - "CHART_COLORS array using CSS variable hsl(var(--chart-N)) for theme consistency"

requirements-completed:
  - DASH-02

duration: 4min
completed: 2026-02-28
---

# Phase 12 Plan 03: Allocation Chart + Dashboard Wiring Summary

**Portfolio allocation donut chart (recharts PieChart, one per currency group) wired into dashboard RSC alongside KPI cards and sparklined depot cards — completes the full morning-check dashboard**

## Performance

- **Duration:** 4 min
- **Started:** 2026-02-28T21:42:47Z
- **Completed:** 2026-02-28T21:46:19Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- Created `PortfolioAllocationChart` "use client" component with recharts donut (innerRadius=65)
- `AllocationEntry` interface exported for RSC→component boundary
- `labelLine={false}` + inline label shows "Depot Name 62%" on each slice
- Returns `null` when all values are 0 (graceful degradation for empty portfolios)
- `allocationsByCurrency` computed from `byCurrencyMap` in dashboard RSC
- Dashboard now renders KPI cards → allocation donut → sparklined depot grid (complete pipeline)

## Task Commits

1. **Task 1: Create PortfolioAllocationChart** - `7b0db6c` (feat)
2. **Task 2: Wire allocation chart into dashboard RSC** - `8fe7821` (feat)

## Files Created/Modified
- `src/components/portfolio-allocation-chart.tsx` — PortfolioAllocationChart + AllocationEntry
- `src/app/(app)/dashboard/page.tsx` — allocationsByCurrency + chart render in Portfolio Summary

## Decisions Made
- Donut chart chosen (Claude's discretion): 2-5 depots fits a donut well; horizontal bar would require more vertical space
- `labelLine={false}`: inline labels "Name NN%" are sufficient for 2-5 depots without connecting lines
- CSS chart variables `hsl(var(--chart-N))` for color consistency with existing depot performance chart

## Deviations from Plan

None — plan executed exactly as written. The DepotCard sparkline wiring (Step 4 in plan) was already implemented in Plan 12-01's dashboard RSC update, so no changes needed there.

## Issues Encountered
None

## Next Phase Readiness
- Phase 12 complete: DASH-01, DASH-02, DASH-03, DASH-04 all delivered
- Dashboard shows total portfolio value + P&L + allocation chart + per-depot sparklines
- Phase 13 (Bulk Data Entry and CSV) can proceed

---
*Phase: 12-portfolio-dashboard*
*Completed: 2026-02-28*
