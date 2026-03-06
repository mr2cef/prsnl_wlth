---
created: 2026-02-27T19:21:55.564Z
title: Differentiate shared or public depot background color
area: ui
files:
  - src/app/(app)/depots/[id]/page.tsx
---

## Problem

When viewing a depot that is shared with you or marked as public (vs your own depot), the page looks identical. There should be a visual distinction — a different background color or subtle indicator — so the user immediately knows they're viewing someone else's depot.

## Solution

TBD — could use a subtle background tint, a banner, or a different card border color for non-owned depots. The `isOwner` flag is already computed in the depot page and could drive conditional styling.
