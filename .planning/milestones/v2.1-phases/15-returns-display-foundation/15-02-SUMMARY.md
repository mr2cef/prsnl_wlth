---
phase: 15-returns-display-foundation
plan: 02
status: complete
started: "2026-03-01"
completed: "2026-03-01"
---

# Plan 15-02: Total Return + Format Sweep — Summary

## What Was Built
1. Added dividend aggregation per ticker on the depot page server component. DIVIDEND transactions are summed per ticker and added to capital gain for total P&L.
2. Updated HoldingRow interface with `dividendsReceived` and `totalReturnPct` fields.
3. Renamed holdings table columns from "Unrealized P&L" / "P&L %" to "Total P&L" / "Total Return".
4. Swept all financial display components to use shared `format.ts` utility, replacing 4 local formatCurrency/formatPercent definitions.
5. Switched all number formatting from de-DE locale to en-US locale.
6. Added `totalDividends` prop to DepotKpiCards for dividend-inclusive return calculations.

## Key Decisions
- Total P&L formula: (currentPrice - avgCost) * quantity + dividendsReceived
- Total Return % formula: totalPnl / totalCost * 100
- DCF calculator uses local wrapper (`formatCurrencyLocal`) since its `currency` prop is nullable (string | null)
- Server-side .toFixed() serialization for RSC boundary left unchanged — only display formatting migrated

## Key Files

### Modified
- `src/app/(app)/depots/[id]/page.tsx` — dividend aggregation per ticker
- `src/components/holdings-table.tsx` — total return columns, shared formatters
- `src/components/depot-kpi-cards.tsx` — shared formatters, totalDividends prop
- `src/components/portfolio-kpi-cards.tsx` — shared formatters
- `src/components/portfolio-allocation-chart.tsx` — shared formatters
- `src/components/depot-performance-chart.tsx` — shared formatters
- `src/components/dcf-calculator.tsx` — shared formatters

## Self-Check: PASSED
- [x] Holdings table shows "Total P&L" and "Total Return" columns
- [x] Dividends included in P&L calculations
- [x] All local formatCurrency/formatPercent deleted (except DCF wrapper)
- [x] en-US locale used everywhere
- [x] Build passes
