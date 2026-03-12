---
created: 2026-03-11T21:37:25.939Z
title: Add read-only shared watchlist viewing
area: ui
files:
  - src/components/watchlist-table.tsx
---

## Problem

Currently users can only see their own watchlist. There's no way to view another user's watchlist. For a multi-user household or investment club scenario, being able to browse what others are watching is valuable — it surfaces ideas, avoids duplicate research, and enables discussion.

## Solution

1. Add a public/shared watchlist concept — each user's watchlist should be viewable by other authenticated users in read-only mode
2. Add a user selector or navigation to switch between "My Watchlist" and other users' watchlists
3. Read-only mode: no editing, no adding/removing stocks, no changing target prices or notes — just viewing
4. Consider a URL scheme like `/watchlist/:userId` for direct linking
5. Respect any future privacy settings (e.g., if a user wants to hide their watchlist)
