# Phase 9: UX Polish & Nav Gaps - Research

**Researched:** 2026-02-27
**Domain:** React component editing — nav item addition, empty-state UX
**Confidence:** HIGH

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DCF-01 | User can open a DCF calculator for any stock — discoverability gap: no nav entry point | Add `Calculator` icon + `/dcf` link to `navItems` arrays in `app-shell.tsx` and `mobile-nav.tsx` |
| WTCH-01 | User can add and remove stocks via live ticker search — UX gap: empty state shows wrong CTA | Replace text-only empty state in `watchlist-table.tsx` with an `<AddToWatchlistDialog>` trigger button |
</phase_requirements>

---

## Summary

Phase 9 closes three tech-debt items identified in the v1.1 milestone audit. All three are minor UX fixes requiring targeted edits to two existing components — no new files, no new dependencies, no API changes.

The DCF nav gap is a pure data change: both `app-shell.tsx` and `mobile-nav.tsx` maintain a `navItems` array. Adding one entry to each array (with the already-imported `Calculator` icon from lucide-react) makes `/dcf` reachable from desktop sidebar, mobile Sheet menu, and mobile bottom bar.

The watchlist empty-state gap is a small component refactor: `watchlist-table.tsx` currently renders a plain text paragraph when `rows.length === 0`. The correct UX is to render the `AddToWatchlistDialog` trigger so users can immediately add a stock. The `AddToWatchlistDialog` component exists and is already rendered in the parent `WatchlistClient`; the `onAdded` callback must be threaded down to `WatchlistTable` as a prop (or the empty-state CTA can live in `WatchlistClient` itself, below the heading section, conditionally).

**Primary recommendation:** Make all three fixes in a single focused plan — two nav edits and one empty-state refactor. Total estimated effort: under 20 lines of code changed.

---

## Standard Stack

### Core (no new dependencies)

| Library / Component | Version | Purpose | Why Standard |
|---------------------|---------|---------|--------------|
| lucide-react | already installed | Icon for DCF nav entry (`Calculator`) | Project uses lucide-react throughout |
| shadcn `Button` | already installed | "Add Stock" CTA in empty state | Project button primitive |
| `AddToWatchlistDialog` | src/components/add-to-watchlist-dialog.tsx | Opens add-stock flow | Already used in `WatchlistClient` |

**Installation:** None required — all dependencies already present.

---

## Architecture Patterns

### Recommended Project Structure

No new files are needed. Changes are limited to:

```
src/
├── components/
│   ├── app-shell.tsx         # Add DCF to navItems array
│   ├── mobile-nav.tsx        # Add DCF to navItems array
│   └── watchlist-table.tsx   # Fix empty state to show Add Stock button
```

### Pattern 1: Nav Item Addition

**What:** Both `app-shell.tsx` and `mobile-nav.tsx` maintain a `navItems` const array. Desktop sidebar, mobile Sheet menu, and mobile bottom nav all render from these arrays.

**When to use:** Adding any new top-level nav destination.

**Current navItems (both files):**
```typescript
const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots",    label: "Depots",    icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
];
```

**Required addition:**
```typescript
// Add after Dividends — import Calculator from "lucide-react" (already used in dcf/page.tsx)
{ href: "/dcf", label: "DCF", icon: Calculator },
```

**Note on mobile bottom nav:** `MobileBottomNav` in `mobile-nav.tsx` is a fixed 5-slot bottom bar. Adding a 5th item makes each slot narrower. This is acceptable for the current 5 items (Dashboard, Depots, Watchlist, Dividends, DCF). The component uses `flex-1` per item so it will distribute evenly.

**Note on active state:** Both files use `pathname.startsWith(href)` for active highlighting. The DCF entry at `/dcf` will correctly highlight for both `/dcf` (landing) and `/dcf/AAPL` (ticker detail) since both paths start with `/dcf`.

### Pattern 2: Empty State with CTA

**What:** The current empty state in `watchlist-table.tsx` (line 229–235) renders only text. The correct pattern is to include the primary action so the user can act immediately.

**Current implementation:**
```typescript
if (rows.length === 0) {
  return (
    <div className="text-center py-12">
      <p className="text-muted-foreground">Your watchlist is empty. Add a stock to get started.</p>
    </div>
  );
}
```

**The problem:** `WatchlistTable` does not receive an `onAdded` callback or the `AddToWatchlistDialog`. The dialog is rendered in `WatchlistClient` as a sibling to `WatchlistTable`.

**Two viable approaches:**

**Option A — Add `onAdded` prop to `WatchlistTable` (preferred):**
- Add `onAdded?: (row: WatchlistRow) => void` to `WatchlistTableProps`
- Pass `<AddToWatchlistDialog onAdded={onAdded} />` inside the empty state
- `WatchlistClient` already passes `handleAdded` to `AddToWatchlistDialog`; pass it through to `WatchlistTable` too

**Option B — Conditional CTA in `WatchlistClient`:**
- Render a second `<AddToWatchlistDialog onAdded={handleAdded} />` in `WatchlistClient` below the heading row, shown only when `rows.length === 0`
- Simpler to implement, but creates two dialog instances in the tree

Option A is cleaner because the empty state lives next to the empty state text. Option B requires two `AddToWatchlistDialog` instances.

**Recommended empty state (Option A):**
```typescript
if (rows.length === 0) {
  return (
    <div className="text-center py-12 space-y-4">
      <p className="text-muted-foreground">Your watchlist is empty.</p>
      {onAdded && <AddToWatchlistDialog onAdded={onAdded} />}
    </div>
  );
}
```

### Anti-Patterns to Avoid

- **Adding Calculator icon without importing it:** `app-shell.tsx` does not yet import `Calculator` from lucide-react. `mobile-nav.tsx` also does not. Both files must add it to their import statements. The DCF page already imports it: `import { Calculator } from "lucide-react"`.
- **Hardcoding the DCF label as "DCF Calculator":** The mobile bottom bar shows labels below icons; "DCF Calculator" is too long. Use `"DCF"` for the label.
- **Showing Refresh instead of Add Stock:** The audit explicitly names a "Refresh button" in the empty state. Looking at the actual code (watchlist-table.tsx line 229–235), there is currently only a text paragraph — no Refresh button visible in the source. The tech debt item likely referred to a prior implementation or the empty state having an unclear CTA. The fix is to add the Add Stock action regardless.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Stock search in empty state | New search component | `AddToWatchlistDialog` (already exists) | Avoids duplication; existing component handles search, validation, POST, and callback |
| DCF icon | Custom SVG | `Calculator` from lucide-react | Already used in `/dcf` landing page; consistent with project icon library |

---

## Common Pitfalls

### Pitfall 1: Mobile Bottom Nav Overflow

**What goes wrong:** Adding a 5th item to `MobileBottomNav` may make icons/labels too small on narrow phones if the design wasn't tested with 5 items.

**Why it happens:** The bar uses `flex-1` per item. 5 items at ~375px wide = ~75px each, which is tight but workable.

**How to avoid:** Keep the DCF label short (`"DCF"` not `"DCF Calculator"`). The existing pattern uses short labels (Dashboard is the longest at 9 chars). `"DCF"` is 3 chars.

**Warning signs:** If the label wraps to two lines, shorten it further or drop the label for the DCF icon only.

### Pitfall 2: Missing Calculator Import

**What goes wrong:** Adding `Calculator` to `navItems` without updating the import statement causes a build error.

**Why it happens:** Both nav files have explicit named imports from lucide-react.

**How to avoid:** Add `Calculator` to the import destructuring in both `app-shell.tsx` (line 8) and `mobile-nav.tsx` (line 3).

### Pitfall 3: Empty State `onAdded` prop optional vs required

**What goes wrong:** Making `onAdded` required on `WatchlistTable` breaks the type contract if consumers don't pass it, or making it optional causes the CTA to silently not render.

**How to avoid:** Make `onAdded` optional (`onAdded?: (row: WatchlistRow) => void`). In `WatchlistClient`, always pass `handleAdded`. The empty state renders the button only when `onAdded` is defined.

---

## Code Examples

Verified from codebase inspection:

### Current app-shell.tsx navItems (to be edited)
```typescript
// Source: src/components/app-shell.tsx lines 8-12 (current import line 8)
import { LayoutDashboard, Briefcase, LogOut, Menu, Bookmark, CalendarDays } from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots",    label: "Depots",    icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
];
```

**After edit:**
```typescript
import { LayoutDashboard, Briefcase, LogOut, Menu, Bookmark, CalendarDays, Calculator } from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots",    label: "Depots",    icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
  { href: "/dcf",       label: "DCF",       icon: Calculator },
];
```

### Current mobile-nav.tsx navItems (to be edited)
```typescript
// Source: src/components/mobile-nav.tsx lines 3-12
import { LayoutDashboard, Briefcase, Bookmark, CalendarDays } from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots",    label: "Depots",    icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
];
```

**After edit:**
```typescript
import { LayoutDashboard, Briefcase, Bookmark, CalendarDays, Calculator } from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/depots",    label: "Depots",    icon: Briefcase },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/dividends", label: "Dividends", icon: CalendarDays },
  { href: "/dcf",       label: "DCF",       icon: Calculator },
];
```

### Watchlist empty state fix (watchlist-table.tsx)

**WatchlistTableProps interface update:**
```typescript
interface WatchlistTableProps {
  rows: WatchlistRow[];
  allTags: Array<{ id: string; name: string; color: string | null }>;
  onRemove: (id: string) => void;
  onTagsUpdated: (entryId: string, newTags: Array<{ id: string; name: string; color: string | null }>) => void;
  onTagCreated: (tag: { id: string; name: string; color: string | null }) => void;
  onAdded?: (row: WatchlistRow) => void; // NEW: for empty-state CTA
}
```

**Empty state block:**
```typescript
if (rows.length === 0) {
  return (
    <div className="text-center py-12 space-y-4">
      <p className="text-muted-foreground">Your watchlist is empty. Add a stock to get started.</p>
      {onAdded && <AddToWatchlistDialog onAdded={onAdded} />}
    </div>
  );
}
```

**WatchlistClient — pass onAdded to WatchlistTable:**
```typescript
<WatchlistTable
  rows={rows}
  allTags={allTags}
  onRemove={handleRemoved}
  onTagsUpdated={handleTagsUpdated}
  onTagCreated={handleTagCreated}
  onAdded={handleAdded}  // NEW
/>
```

**Import addition in watchlist-table.tsx:**
```typescript
import { AddToWatchlistDialog } from "@/components/add-to-watchlist-dialog";
```

---

## State of the Art

| Old Approach | Current Approach | Notes |
|--------------|-----------------|-------|
| DCF only reachable via ticker link clicks | DCF reachable from nav | After this phase |
| Watchlist empty state: text only | Watchlist empty state: text + Add Stock button | After this phase |

---

## Open Questions

1. **Does `AddToWatchlistDialog` import in `watchlist-table.tsx` create a circular dependency?**
   - What we know: `watchlist-table.tsx` is imported by `watchlist-client.tsx`. `add-to-watchlist-dialog.tsx` imports `WatchlistRow` type from `watchlist-table.tsx`.
   - What's unclear: Whether importing `AddToWatchlistDialog` inside `watchlist-table.tsx` creates a circular module reference.
   - Recommendation: If circular dependency is detected at build time, use Option B instead (conditional second `<AddToWatchlistDialog>` in `WatchlistClient` shown only when `rows.length === 0`). Option B avoids the cross-import entirely.

2. **Mobile bottom nav: is 5 items acceptable at this design stage?**
   - What we know: Current nav has 4 items. The design has `flex-1` per item. 5 items at 375px = 75px/item — tight but standard for mobile nav patterns.
   - Recommendation: Proceed with 5 items. If the label wraps, "DCF" is short enough to avoid wrapping on any modern device width.

---

## Validation Architecture

> `workflow.nyquist_validation` is not set in `.planning/config.json` — skipping this section.

---

## Sources

### Primary (HIGH confidence)

- Direct codebase inspection — `src/components/app-shell.tsx` (current navItems, imports, structure)
- Direct codebase inspection — `src/components/mobile-nav.tsx` (current navItems, imports, structure)
- Direct codebase inspection — `src/components/watchlist-table.tsx` (empty state implementation, lines 229–235)
- Direct codebase inspection — `src/components/watchlist-client.tsx` (AddToWatchlistDialog usage, handleAdded callback)
- Direct codebase inspection — `src/components/add-to-watchlist-dialog.tsx` (component interface, onAdded prop)
- Direct codebase inspection — `src/app/(app)/dcf/page.tsx` (confirms `/dcf` landing page exists and is functional)
- `.planning/v1.1-MILESTONE-AUDIT.md` — authoritative list of gaps to close

### Secondary (MEDIUM confidence)

- None needed — all changes are internal codebase edits with no external library dependencies.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new dependencies; all components already exist in codebase
- Architecture: HIGH — changes are additive edits to existing arrays and interfaces
- Pitfalls: HIGH — circular import risk is the only non-obvious concern; Option B fallback documented

**Research date:** 2026-02-27
**Valid until:** Indefinite — changes are against stable, fully-implemented components with no external dependencies
