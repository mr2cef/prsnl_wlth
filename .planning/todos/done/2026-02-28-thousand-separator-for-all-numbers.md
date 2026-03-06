---
created: 2026-02-28T00:00:00Z
title: Add thousand separator for all numbers through the app
area: ui
files: []
---

## Problem

Numbers throughout the app (balances, amounts, prices, etc.) are displayed without thousand separators, making large numbers hard to read. For example, 1000000 should display as 1,000,000.

## Solution

Audit all numeric displays across the app and ensure consistent thousand separator formatting. Consider creating a shared formatting utility (e.g., `formatNumber`, `formatCurrency`) to standardize output. Apply to: balances, transaction amounts, portfolio values, scorecard metrics, DCF calculator inputs/outputs, and any other numeric fields.
