---
created: 2026-03-06T19:01:21.336Z
title: Unify number font styles across the app
area: ui
files: []
---

## Problem

Numbers displayed throughout the app use different font styles (size, weight, family) depending on where they appear — KPI cards, holdings tables, transaction lists, charts, etc. This inconsistency makes the UI feel unpolished and harder to scan.

## Solution

Audit all numeric displays across the app and identify which font styles (family, size, weight, tabular-nums) are used in each location. Define a consistent set of number typography rules (e.g., tabular figures for alignment, consistent weight for financial values) and apply them app-wide. Consider using Tailwind utility classes or a shared component for numeric display.
