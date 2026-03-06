---
created: 2026-02-28T00:00:00Z
title: Multicurrency support — compute all values in depot currency
area: ui
files:
  - src/components/depot-kpi-cards.tsx
  - src/components/depot-performance-chart.tsx
  - src/components/depot-holdings-section.tsx
  - src/components/holdings-table.tsx
  - src/components/transaction-history.tsx
  - src/components/depot-performance-section.tsx
  - src/components/depot-page-client.tsx
  - src/app/(app)/dashboard/page.tsx
---

## Problem

Positions and transactions in a depot may be denominated in different currencies (e.g., a EUR depot holding USD stocks). Currently values are not consistently converted to the depot's base currency, leading to incorrect totals in KPI cards, performance charts, holdings tables, and the dashboard.

The dividend calendar is an intentional exception — it should continue to display values in each dividend's native currency.

## Solution

1. **FX conversion layer**: Introduce a currency conversion utility that applies exchange rates to convert any value to the depot's base currency. Rates can be fetched/cached from an external source or stored in the DB.

2. **Audit all depot-scoped views** and ensure aggregated values (total value, gain/loss, invested capital, KPIs, chart data) are converted before display:
   - `depot-kpi-cards.tsx`
   - `depot-performance-chart.tsx` / `depot-performance-section.tsx`
   - `holdings-table.tsx` / `depot-holdings-section.tsx`
   - `transaction-history.tsx`
   - `depot-page-client.tsx`
   - Dashboard depot cards

3. **Dividend calendar exception**: Keep `dividend-calendar-table.tsx` showing each dividend in its own currency (already the case or intentional design).

4. Decide where conversion happens — ideally server-side in API/data layer so components receive pre-converted values, rather than each component doing its own conversion.
