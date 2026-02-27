---
phase: 09-ux-polish-nav-gaps
verified: 2026-02-27T21:40:00Z
status: human_needed
score: 6/6 must-haves verified
human_verification:
  - test: "Navigate to /dcf in browser; verify sidebar DCF entry highlights"
    expected: "DCF entry shows accent background when pathname is /dcf"
    why_human: "pathname.startsWith logic verified in code; visual rendering requires browser"
  - test: "Navigate to /dcf/[any-ticker]; verify sidebar DCF entry still highlights"
    expected: "DCF entry stays highlighted on sub-paths like /dcf/AAPL"
    why_human: "startsWith('/dcf') covers sub-paths in logic but visual confirmation needed"
  - test: "Open watchlist with no stocks; verify empty state CTA"
    expected: "Centered 'Your watchlist is empty.' text with an Add Stock button below; clicking it opens AddToWatchlistDialog"
    why_human: "UI flow (button click opens dialog) cannot be verified by static grep"
  - test: "Open mobile bottom nav; verify DCF is the 5th entry with Calculator icon and label 'DCF'"
    expected: "5-item bottom bar: Dashboard, Depots, Watchlist, Dividends, DCF — all visible and tappable"
    why_human: "Mobile layout (flex overflow, label truncation) can only be confirmed visually"
---

# Phase 9: UX Polish & Nav Gaps — Verification Report

**Phase Goal:** Close non-critical gaps from v1.1 audit — add DCF calculator nav entry points and fix watchlist empty state UX
**Verified:** 2026-02-27T21:40:00Z
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Sidebar nav includes a DCF link that navigates to /dcf | VERIFIED | `app-shell.tsx:19` — `{ href: "/dcf", label: "DCF", icon: Calculator }` in `navItems`; iterated at line 41 (sidebar) and line 95 (Sheet menu) |
| 2 | Mobile bottom nav includes a DCF icon+label that navigates to /dcf | VERIFIED | `mobile-nav.tsx:12` — same `navItems` entry; rendered by `MobileBottomNav` via map at line 19 |
| 3 | Mobile Sheet menu includes a DCF link that navigates to /dcf | VERIFIED | `app-shell.tsx:95` — Sheet `<nav>` iterates the same `navItems` array; DCF entry is present |
| 4 | DCF nav entry highlights when pathname starts with /dcf | VERIFIED | `app-shell.tsx:47,102` and `mobile-nav.tsx:25` all use `pathname.startsWith(href)`; this matches both `/dcf` and `/dcf/[ticker]` |
| 5 | Watchlist empty state shows an Add Stock button that opens the add-stock dialog | VERIFIED | `watchlist-client.tsx:90-94` — `rows.length === 0` guard renders `<AddToWatchlistDialog onAdded={handleAdded} />` inside centered empty state `<div>` |
| 6 | Watchlist empty state no longer shows only plain text with no actionable CTA | VERIFIED | Empty state block (lines 91-94) includes both `<p>` text AND `<AddToWatchlistDialog>` component; old plain-text-only path in `watchlist-table.tsx:229-235` is now bypassed because `WatchlistTable` never renders when `rows.length === 0` |

**Score:** 6/6 truths verified

---

### Required Artifacts

| Artifact | Provides | Exists | Substantive | Wired | Status |
|----------|----------|--------|-------------|-------|--------|
| `src/components/app-shell.tsx` | DCF nav item in sidebar and Sheet menu | Yes | Yes — Calculator import (line 8) + DCF entry in navItems (line 19); navItems rendered in both sidebar (line 41) and Sheet (line 95) | Yes — consumed by AppShell layout which wraps all authenticated pages | VERIFIED |
| `src/components/mobile-nav.tsx` | DCF nav item in bottom bar | Yes | Yes — Calculator import (line 4) + DCF entry in navItems (line 12); rendered in MobileBottomNav map (line 19) | Yes — imported and rendered by app-shell.tsx (line 12) | VERIFIED |
| `src/components/watchlist-client.tsx` | Empty state with AddToWatchlistDialog CTA | Yes | Yes — `rows.length === 0` conditional (line 90) renders centered empty state with `AddToWatchlistDialog` (line 93) AND guards `WatchlistTable` render (line 96) | Yes — imported `AddToWatchlistDialog` (line 5); used at lines 88 and 93 | VERIFIED |

---

### Key Link Verification

| From | To | Via | Pattern | Status | Detail |
|------|----|-----|---------|--------|--------|
| `src/components/app-shell.tsx` | `/dcf` | navItems array entry with Calculator icon | `href.*"/dcf"` | WIRED | Line 19: `{ href: "/dcf", label: "DCF", icon: Calculator }` — href rendered in both sidebar Link (line 43) and Sheet Link (line 97) |
| `src/components/mobile-nav.tsx` | `/dcf` | navItems array entry with Calculator icon | `href.*"/dcf"` | WIRED | Line 12: same entry; href rendered in MobileBottomNav Link (line 20) |
| `src/components/watchlist-client.tsx` | `src/components/add-to-watchlist-dialog.tsx` | conditional AddToWatchlistDialog render in empty state | `rows\.length === 0` | WIRED | Line 90: `rows.length === 0` guard; line 93: `<AddToWatchlistDialog onAdded={handleAdded} />` inside empty state block |

---

### Requirements Coverage

The PLAN frontmatter claims DCF-01 and WTCH-01. Both IDs exist in REQUIREMENTS.md but their traceability table maps them primarily to Phase 6 and Phase 5 respectively. Phase 9 addresses the *UX / discoverability sub-aspects* of these requirements as identified by the v1.1 audit. This is expected and consistent with the ROADMAP.md Phase 9 entry: "DCF-01 (discoverability), WTCH-01 (empty state UX)".

| Requirement | REQUIREMENTS.md Description | Primary Phase | Phase 9 Aspect | Status | Evidence |
|-------------|------------------------------|--------------|----------------|--------|----------|
| DCF-01 | User can open a DCF calculator for any stock | Phase 6 (core functionality) | Discoverability gap: no nav entry in sidebar or mobile nav | SATISFIED (gap closed) | DCF entry in `navItems` in both `app-shell.tsx` and `mobile-nav.tsx`; audit items DCF-NAV and DCF-DIRECT-NAV resolved |
| WTCH-01 | User can add and remove stocks from their personal watchlist | Phase 5 (core functionality) | UX gap: empty state lacked actionable Add Stock CTA | SATISFIED (gap closed) | `watchlist-client.tsx` empty-state block renders `AddToWatchlistDialog`; audit tech-debt item resolved |

**Orphaned requirements in REQUIREMENTS.md for Phase 9:** None — REQUIREMENTS.md Traceability table does not list Phase 9 explicitly. Phase 9 is a gap-closure phase and its requirement IDs are supplements to Phase 5 and Phase 6 primary implementations.

**Audit items resolved (from `v1.1-MILESTONE-AUDIT.md`):**

| Audit Item | ID | Resolution |
|------------|-----|------------|
| DCF Calculator has no sidebar or mobile nav entry point | DCF-NAV | Calculator icon + `/dcf` href in `navItems` in `app-shell.tsx` and `mobile-nav.tsx` |
| User cannot navigate directly to DCF calculator from nav | DCF-DIRECT-NAV | Same navItems entries; `/dcf` is now directly reachable from sidebar, Sheet menu, and mobile bottom nav |
| Empty state shows Refresh button instead of Add Stock button | WTCH-01 UX | `watchlist-client.tsx` `rows.length === 0` block renders `AddToWatchlistDialog` with no Refresh button |

**All 3 tech debt items from v1.1 audit are closed.**

---

### Anti-Patterns Found

No anti-patterns detected in the 3 modified files:

- No TODO/FIXME/XXX/HACK/PLACEHOLDER comments
- No stub return values (`return null`, `return {}`, `return []`)
- No empty handlers (`onClick={() => {}`)
- No console.log-only implementations

---

### Commit Verification

Both task commits documented in SUMMARY.md exist and contain correct diffs:

| Commit | Hash | Files | Description |
|--------|------|-------|-------------|
| Task 1 | `0063197` | `app-shell.tsx` (+2 lines), `mobile-nav.tsx` (+2 lines) | Add Calculator import + DCF navItems entry to both files |
| Task 2 | `7c57b28` | `watchlist-client.tsx` (+14, -7 lines) | Add `rows.length === 0` guard with centered `AddToWatchlistDialog` empty state |

---

### Human Verification Required

#### 1. DCF Sidebar Active Highlight

**Test:** Navigate to `/dcf` in the browser while signed in.
**Expected:** The DCF entry in the sidebar shows `bg-accent text-accent-foreground` (highlighted state); all other entries remain in muted state.
**Why human:** `pathname.startsWith('/dcf')` is confirmed in code; actual CSS class application and visual rendering requires a browser.

#### 2. DCF Active Highlight on Sub-paths

**Test:** Navigate to `/dcf/AAPL` (or any ticker).
**Expected:** The DCF sidebar entry remains highlighted because `pathname.startsWith('/dcf')` matches `/dcf/AAPL`.
**Why human:** Logic is correct in code; confirm visually that no layout shift or de-highlighting occurs on sub-paths.

#### 3. Watchlist Empty State CTA

**Test:** Open the Watchlist page with an empty watchlist (remove all entries or use a fresh account).
**Expected:** Page shows "Your watchlist is empty." text with an Add Stock button centered below it. The top-right Add Stock button also remains visible.
**Why human:** The conditional render is verified in code; the dialog open/close interaction and visual centering require UI testing.

#### 4. Mobile Bottom Nav — 5-Item Layout

**Test:** View the app on a mobile viewport (< 768px); observe the bottom navigation bar.
**Expected:** Five items — Dashboard, Depots, Watchlist, Dividends, DCF — all visible with icons and labels; none truncated or hidden due to space constraints.
**Why human:** Mobile flex layout with 5 items instead of 4 may cause label truncation or icon-only display on narrow screens; requires device/emulator check.

---

### Gaps Summary

No gaps found. All 6 must-have truths are verified in the actual codebase. All 3 artifact files exist, are substantive, and are wired. All 3 key links are confirmed present. No anti-patterns. Only items pending are 4 human UI checks for visual/interactive behavior that grep cannot confirm.

---

_Verified: 2026-02-27T21:40:00Z_
_Verifier: Claude (gsd-verifier)_
