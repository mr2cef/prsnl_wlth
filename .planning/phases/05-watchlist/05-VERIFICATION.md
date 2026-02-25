---
phase: 05-watchlist
verified: 2026-02-25T20:21:50Z
status: human_needed
score: 14/15 must-haves verified
re_verification: false
human_verification:
  - test: "Open /watchlist as authenticated user and click 'Add Stock', search for AAPL, click it, press 'Add to Watchlist'"
    expected: "AAPL appears in the table immediately after router.refresh() completes — no full page reload visible"
    why_human: "router.refresh() behavior and table update after add cannot be verified without a running browser session"
  - test: "Click the X on a watchlist row"
    expected: "Row disappears immediately from the local state (no reload)"
    why_human: "Local state mutation on DELETE requires live interaction to confirm"
  - test: "Add two tags to your account, assign them to two different rows, then click both tag badges in the filter strip"
    expected: "Only rows that have BOTH tags are shown (AND semantics visible in rendered output)"
    why_human: "AND filter logic is correctly coded but display outcome requires real data + browser"
  - test: "Open the tag-edit dropdown on a row, type a new tag name, press Add — then press Save"
    expected: "New tag appears in the tag filter strip for all rows immediately; selected entry shows the new tag"
    why_human: "allTags local state propagation to all TagEditor instances requires live interaction"
  - test: "Try adding the same ticker twice via the Add Stock dialog"
    expected: "Second attempt shows an inline error: '<TICKER> is already in your watchlist.'"
    why_human: "409 path requires a real API call; cannot be verified statically"
---

# Phase 5: Watchlist Verification Report

**Phase Goal:** Each user has a personal watchlist where they can track stocks independently of their depots, organized by free-form tags with inline KPI visibility
**Verified:** 2026-02-25T20:21:50Z
**Status:** human_needed
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
|----|-------|--------|----------|
| 1  | POST /api/watchlist/entries adds a stock and returns 201 with {id} | VERIFIED | `entries/route.ts:46-50` — `watchlistEntry.create` → `Response(JSON.stringify({id:entry.id}), {status:201})` |
| 2  | DELETE /api/watchlist/entries/[id] removes the entry and returns 204 | VERIFIED | `[id]/route.ts:19-23` — `deleteMany` with ownership filter → `Response(null, {status:204})` |
| 3  | POST /api/watchlist/tags creates a tag and returns 201 with {id, name} | VERIFIED | `tags/route.ts:57-63` — `tag.create` → `Response(JSON.stringify({id,name}), {status:201})` |
| 4  | PUT /api/watchlist/entries/[id]/tags atomically replaces the tag set | VERIFIED | `[id]/tags/route.ts:68-73` — `prisma.$transaction([deleteMany, createMany])` |
| 5  | Duplicate ticker returns 409, duplicate tag name returns 409 | VERIFIED | Both files catch `P2002` → 409 with descriptive error message |
| 6  | All routes return 401 for unauthenticated requests | VERIFIED | All four routes call `auth.api.getSession` at top and return 401 if session is null |
| 7  | Navigating to /watchlist shows the watchlist page for authenticated user | VERIFIED | `page.tsx:10-11` — `getSession` + `redirect('/login')` guard; page renders `WatchlistTable` |
| 8  | Watchlist nav link appears in desktop sidebar and mobile nav | VERIFIED | `app-shell.tsx:17` and `mobile-nav.tsx:10` both contain `href: "/watchlist"` with `Bookmark` icon |
| 9  | RSC page batch-fetches FundamentalsCache and getCachedQuote in parallel | VERIFIED | `page.tsx:26-32` — `Promise.all([fundamentalsCache.findMany, Promise.all(tickers.map(getCachedQuote))])` |
| 10 | No per-entry API calls at render time | VERIFIED | Single `fundamentalsCache.findMany` with `ticker: { in: tickers }`; no loop over entries for DB calls |
| 11 | All Decimal fields serialized to strings before RSC boundary | VERIFIED | `page.tsx:48-49` — `peRatio?.toFixed(2)`, `dividendYield?.toFixed(6)` before passing to `WatchlistTable` |
| 12 | User can filter watchlist by one or more tags (AND semantics) | VERIFIED | `watchlist-table.tsx:201-206` — `every((tid) => r.tags.some((t) => t.id === tid))` — correct AND filter |
| 13 | Each row shows P/E via formatKpi and Dividend Yield as percentage | VERIFIED | `watchlist-table.tsx:316` uses `formatKpi(row.peRatio)`; line 319-321 uses `parseFloat(row.dividendYield)*100).toFixed(2)+'%'` |
| 14 | Tag assignment Popover uses inline create and PUT /api/watchlist/entries/[id]/tags | VERIFIED | `TagEditor` component: `fetch('/api/watchlist/entries/${entryId}/tags', {method:'PUT'})` on Save; `fetch('/api/watchlist/tags', {method:'POST'})` on create |
| 15 | Empty watchlist shows helpful message with Add button | PARTIAL | Empty state message is correct ("Your watchlist is empty. Add a stock to get started.") but shows a "Refresh" button instead of an `AddToWatchlistDialog` trigger — Add Stock button is absent from empty state |

**Score:** 14/15 truths verified (1 partial — empty state Add button missing)

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/app/api/watchlist/entries/route.ts` | GET list + POST add watchlist entry | VERIFIED | Exports `POST`; auth, stock upsert, watchlistEntry.create, P2002 catch |
| `src/app/api/watchlist/entries/[id]/route.ts` | DELETE remove watchlist entry | VERIFIED | Exports `DELETE`; ownership-scoped deleteMany, 204 |
| `src/app/api/watchlist/tags/route.ts` | GET list user tags + POST create tag | VERIFIED | Exports `GET` and `POST`; auth, P2002 catch on POST |
| `src/app/api/watchlist/entries/[id]/tags/route.ts` | PUT replace tag set atomically | VERIFIED | Exports `PUT`; entry ownership check, tag ownership check, `$transaction` |
| `src/app/(app)/watchlist/page.tsx` | RSC page with compound data load | VERIFIED | Auth guard, batch findMany, Promise.all, Decimal serialization, WatchlistTable + WatchlistActions rendered |
| `src/components/app-shell.tsx` | Desktop nav with Watchlist link | VERIFIED | `{ href: '/watchlist', label: 'Watchlist', icon: Bookmark }` present |
| `src/components/mobile-nav.tsx` | Mobile nav with Watchlist link | VERIFIED | `{ href: '/watchlist', label: 'Watchlist', icon: Bookmark }` present |
| `src/components/watchlist-table.tsx` | Full WatchlistTable with filter, KPIs, tag editing, remove | VERIFIED | 343 lines; tag filter strip, AND filter, 7-column table, TagEditor via DropdownMenu, handleRemove, formatKpi, dividendYield percentage |
| `src/components/add-to-watchlist-dialog.tsx` | Dialog with TickerSearchInput for adding stocks | VERIFIED | Dialog + TickerSearchInput in BUY mode, POST /api/watchlist/entries, 409 handling, onAdded callback |
| `src/components/watchlist-actions.tsx` | Client boundary for useRouter in RSC page | VERIFIED | 9-line `'use client'` wrapper holding useRouter, renders `<AddToWatchlistDialog onAdded={() => router.refresh()} />` |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `entries/route.ts` | `prisma.stock` | `stock.upsert` before `watchlistEntry.create` | WIRED | Line 39: `prisma.stock.upsert({where:{ticker},create:{ticker},update:{}})` |
| `[id]/tags/route.ts` | `prisma.$transaction` | `deleteMany + createMany` atomically | WIRED | Lines 68-73: `prisma.$transaction([prisma.watchlistTag.deleteMany, prisma.watchlistTag.createMany])` |
| `page.tsx` | `prisma.fundamentalsCache` | batch `findMany` with tickers | WIRED | Line 27: `prisma.fundamentalsCache.findMany({where:{ticker:{in:tickers}},...})` |
| `page.tsx` | `getCachedQuote` | `Promise.all(tickers.map(getCachedQuote))` | WIRED | Lines 3 + 31: imported and used in parallel Promise.all |
| `page.tsx` | `WatchlistTable` | serialized `WatchlistRow[]` prop (no Decimal objects) | WIRED | Line 67: `<WatchlistTable rows={rows} allTags={allTags} />` with Decimal-free rows |
| `watchlist-table.tsx` | `DELETE /api/watchlist/entries/[id]` | fetch on remove button click | WIRED | Line 209: `fetch('/api/watchlist/entries/${id}', {method:'DELETE'})` |
| `watchlist-table.tsx` | `PUT /api/watchlist/entries/[id]/tags` | fetch on TagEditor Save | WIRED | Line 59: `fetch('/api/watchlist/entries/${entryId}/tags', {method:'PUT',...})` |
| `add-to-watchlist-dialog.tsx` | `POST /api/watchlist/entries` | fetch on Add confirmation | WIRED | Line 31: `fetch('/api/watchlist/entries', {method:'POST',body:JSON.stringify({ticker:selectedStock.symbol})})` |
| `watchlist-table.tsx` | `formatKpi` | import from `@/lib/format-kpi` | WIRED | Line 22: `import {formatKpi} from '@/lib/format-kpi'`; line 316: `{formatKpi(row.peRatio)}` |

All 9 key links are WIRED.

---

## Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| WTCH-01 | 05-01, 05-03 | User can add and remove stocks from their personal watchlist via live ticker search | SATISFIED | POST /api/watchlist/entries + AddToWatchlistDialog with TickerSearchInput; DELETE /api/watchlist/entries/[id] + handleRemove in WatchlistTable |
| WTCH-02 | 05-01, 05-03 | User can create tags and assign multiple tags to watchlist entries | SATISFIED | POST /api/watchlist/tags + TagEditor inline create; PUT /api/watchlist/entries/[id]/tags atomic replacement; TagEditor DropdownMenu with checkbox-style toggles |
| WTCH-03 | 05-03 | User can filter their watchlist by one or more tags | SATISFIED | Tag filter strip in WatchlistTable; AND semantics: `every((tid) => r.tags.some((t) => t.id === tid))`; badge toggles with visual selected/unselected state |
| WTCH-04 | 05-02, 05-03 | User can see current price, P/E, and Dividend Yield for each watchlist entry | SATISFIED | RSC page serializes peRatio/dividendYield/currentPrice; WatchlistTable renders: formatKpi(row.peRatio), `${(parseFloat(row.dividendYield)*100).toFixed(2)}%`, `${row.currentPrice} ${row.currency}` |

All 4 WTCH requirements are SATISFIED. No orphaned requirements found.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `watchlist-table.tsx` | 234 | Empty state shows `<Button onClick={() => router.refresh()}>Refresh</Button>` instead of an AddToWatchlistDialog trigger | Warning | User in empty state has no direct path to add a stock; they must scroll up to the page-level "Add Stock" button — minor UX friction, not a blocker |

No TODO/FIXME/XXX/PLACEHOLDER code stubs. No empty implementations. No static returns from DB routes.

---

## Human Verification Required

### 1. Add stock flow end-to-end

**Test:** Log in, navigate to /watchlist (empty), click "Add Stock" in the page header, search for "AAPL", select the result, click "Add to Watchlist"
**Expected:** Dialog closes, page refreshes via `router.refresh()`, AAPL row appears in the table with ticker, name, current price, P/E, and Div Yield columns populated
**Why human:** router.refresh() behavior and the resulting RSC re-render cannot be verified statically

### 2. Remove stock without reload

**Test:** With at least one entry in the watchlist, click the X button on a row
**Expected:** The row disappears immediately from the local state without a full page reload
**Why human:** Local state mutation on `handleRemove` requires live interaction

### 3. AND tag filter behavior

**Test:** Add two tags (e.g. "Tech" and "Growth"), assign both to one entry and only "Tech" to another. Click both tag badges in the filter strip.
**Expected:** Only the row with BOTH tags remains visible; the row with only "Tech" is hidden
**Why human:** Filter logic is correct in code but the visual outcome requires real data

### 4. Inline tag creation propagation

**Test:** Open the tag-edit dropdown on any row, type a new tag name in the input, press Add. Then open the dropdown on a different row.
**Expected:** The newly created tag appears in both dropdowns immediately (allTags local state updated)
**Why human:** Shared allTags state propagation across multiple TagEditor instances requires live testing

### 5. Duplicate ticker 409 error display

**Test:** Add a stock (e.g. MSFT) to the watchlist. Open the Add Stock dialog again and add MSFT a second time.
**Expected:** Inline error message "MSFT is already in your watchlist." appears below the Add button — dialog does not close
**Why human:** Requires a real POST call that returns 409 from the live API

---

## Gaps Summary

No structural gaps found. All API routes are substantive and correctly wired. All client components are fully implemented (not stubs). All key links verified. The one partial item — empty state lacks an "Add Stock" button — is a minor UX deviation from the plan spec (plan specified an Add button in the empty state; implementation shows a Refresh button instead, with the Add Stock button only in the page header). This does not block goal achievement since the Add Stock action is accessible from the page header.

The 5 human verification items are the only remaining gate before declaring the phase fully passed.

---

_Verified: 2026-02-25T20:21:50Z_
_Verifier: Claude (gsd-verifier)_
