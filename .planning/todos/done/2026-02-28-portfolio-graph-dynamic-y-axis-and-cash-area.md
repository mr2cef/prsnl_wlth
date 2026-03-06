---
created: 2026-02-28T00:00:00Z
title: Portfolio graph dynamic Y axis and fix gray area to show cash
area: ui
files:
  - src/components/depot-performance-chart.tsx
  - src/components/depot-performance-section.tsx
---

## Problem

Two issues with the portfolio performance graph:

1. **Static Y axis**: The Y axis does not scale dynamically to the data range, making the chart hard to read when portfolio values are clustered in a narrow range.

2. **Gray background area is wrong**: The gray filled area behind the portfolio line currently represents invested capital, but it should represent the cash held in the portfolio. The intent is to visually separate "cash sitting idle" from "money put to work in investments."

## Solution

1. Set Y axis domain to `[dataMin - padding, dataMax + padding]` (or similar auto-scale) instead of starting from 0 or a fixed range.

2. Change the reference area / background fill data series from `investedCapital` to `cash` (or equivalent field from the portfolio data). Audit `depot-performance-chart.tsx` to find where the gray area series is defined and update the data source.
