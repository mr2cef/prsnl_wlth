---
created: 2026-02-28T00:00:00Z
title: Dividends should count as return on investment
area: ui
files: []
---

## Problem

Currently dividend income is not factored into return on investment calculations or portfolio performance displays. This means total return figures are understated — only capital gains (price appreciation) are shown, ignoring the income component of returns.

## Solution

Two areas to address:

1. **Total return % calculation**: Change the ROI/return formula from `(current value - cost basis) / cost basis` to `(current value + total dividends received - cost basis) / cost basis`.

2. **Portfolio performance display**: Include cumulative dividend income in the gain/loss figures shown on portfolio/depot views so users see their true total return.

Audit the relevant calculation logic and UI components to ensure dividend data (already stored) flows into both calculations. Consider showing a breakdown: capital gain + dividend income = total return.
