---
phase: 07-performance-graph
status: passed
verified: 2026-02-27
requirements: [PERF-01, PERF-02]
must_have_score: 16/16
---

# Phase 07: Performance Graph — Verification

## Phase Goal
Each depot shows an interactive performance chart (invested capital vs. market value) with KPI score cards, time range presets, and brush scrubber — computed on-demand from transaction history + historical prices (no snapshot table).

## Requirements Coverage

| Requirement | Status | Evidence |
|------------|--------|----------|
| PERF-01 | Complete | Performance graph with two-series chart, KPI cards, time presets, brush |
| PERF-02 | Complete | "History starts accumulating from today" placeholder for empty depots |

## Must-Haves Verification

### Plan 07-01: Performance Timeline Engine

| # | Must-Have | Status | Evidence |
|---|-----------|--------|----------|
| 1 | GET /api/depots/:id/performance returns JSON array of {date, investedCapital, marketValue} | PASS | `src/app/api/depots/[id]/performance/route.ts` exports GET handler, calls computePerformanceTimeline, returns Response.json(timeline) |
| 2 | API returns empty array for depots with no transactions | PASS | `performance.ts` line 44: `if (transactions.length === 0) return []` |
| 3 | Historical prices missing from PriceCache are backfilled via yf.historical() and stored | PASS | `performance.ts` lines 84-134: checks hasData, calls yf.historical(), upserts into PriceCache |
| 4 | Invested capital uses Decimal arithmetic throughout; number only at serialization | PASS | `investedCapital` is `Prisma.Decimal`, `.toNumber()` only at line 207 when emitting ChartPoint |
| 5 | Days with missing price data for any held ticker are skipped | PASS | `performance.ts` lines 191-203: `allPricesAvailable` flag, `if (!allPricesAvailable) continue` |

### Plan 07-01: Artifacts

| Artifact | Status | Evidence |
|----------|--------|----------|
| `src/lib/performance.ts` exports computePerformanceTimeline, ChartPoint | PASS | File exists, exports verified |
| `src/app/api/depots/[id]/performance/route.ts` exports GET | PASS | File exists, auth + access check + query params |
| `src/components/ui/chart.tsx` (shadcn chart) | PASS | File exists, recharts 2.15.4 in package.json |

### Plan 07-01: Key Links

| Link | Status | Evidence |
|------|--------|----------|
| route.ts imports computePerformanceTimeline from performance.ts | PASS | `import { computePerformanceTimeline } from "@/lib/performance"` |
| performance.ts uses prisma.priceCache.findMany for batch fetch | PASS | Line 64: `prisma.priceCache.findMany(...)` |

### Plan 07-02: Performance Chart UI

| # | Must-Have | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Two-series chart: invested capital as subtle filled area, market value as bold line | PASS | Area (strokeWidth 1, gradient fill) + Line (strokeWidth 2) in ComposedChart |
| 2 | Gap between series color-coded: green when MV > IC, red when below | PASS | `gapFillColor`/`gapStrokeColor` computed from overall gain/loss |
| 3 | Tooltip shows date, invested capital, market value, absolute gain/loss, % gain/loss | PASS | CustomTooltip component renders all 5 values |
| 4 | KPI cards: total return %, CAGR, total invested, market value, gain/loss | PASS | 5 KPI entries in DepotKpiCards |
| 5 | KPIs update when visible time range changes | PASS | `visibleData` state passed to KpiCards, updated by presets and brush |
| 6 | Gain/loss values green for positive, red for negative | PASS | `text-green-500`/`text-red-500` conditional classes |
| 7 | Time range preset buttons (1M, 3M, 6M, 1Y, All) | PASS | TIME_PRESETS array, button group renders all 5 |
| 8 | Brush/scrubber below chart for custom range | PASS | Recharts Brush component with onChange handler |
| 9 | Default view is All time | PASS | `activePreset` defaults to `"All"` |
| 10 | No transactions shows "History starts accumulating from today" | PASS | `depot-performance-section.tsx` line 108 |
| 11 | No price data shows "Price history unavailable" message | PASS | `depot-performance-section.tsx` line 152 |

### Plan 07-02: Artifacts

| Artifact | Status | Min Lines | Actual Lines |
|----------|--------|-----------|-------------|
| `src/components/depot-performance-chart.tsx` | PASS | 80 | 189 |
| `src/components/depot-kpi-cards.tsx` | PASS | 30 | 99 |
| `src/components/depot-performance-section.tsx` | PASS | 50 | 194 |

### Plan 07-02: Key Links

| Link | Status | Evidence |
|------|--------|----------|
| DepotPerformanceSection fetches /api/depots/[id]/performance | PASS | `fetch(\`/api/depots/${depotId}/performance\`)` |
| Section passes chartData to DepotPerformanceChart | PASS | `<DepotPerformanceChart data={visibleData} />` |
| Section passes data to DepotKpiCards | PASS | `<DepotKpiCards data={visibleData} currency={depotCurrency} />` |
| Depot page renders DepotPerformanceSection | PASS | `page.tsx` imports and renders component |

## TypeScript Compilation

```
npx tsc --noEmit — zero errors in new files
(Pre-existing snapshots/route.js error unrelated to Phase 07)
```

## Score

**Must-Haves:** 16/16 PASSED
**Artifacts:** 6/6 PRESENT
**Key Links:** 5/5 VERIFIED
**Requirements:** 2/2 COMPLETE

## Result: PASSED

All Phase 07 must-haves verified. Performance graph feature complete with on-demand computation, interactive chart, KPI score cards, time range controls, and proper empty states.
