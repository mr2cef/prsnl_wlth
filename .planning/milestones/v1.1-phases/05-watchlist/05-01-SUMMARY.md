---
phase: 05-watchlist
plan: 01
subsystem: api
tags: [prisma, zod, nextjs, watchlist, tags]

# Dependency graph
requires:
  - phase: 01-foundation
    provides: auth pattern (auth.api.getSession), prisma client, Next.js API route structure
  - phase: 02-stock-data-cache
    provides: Stock model with ticker PK (FK target for WatchlistEntry)
provides:
  - POST /api/watchlist/entries — add stock to watchlist (auth, stock upsert, 409 on duplicate)
  - DELETE /api/watchlist/entries/[id] — remove watchlist entry (ownership-scoped)
  - GET /api/watchlist/tags — list user tags
  - POST /api/watchlist/tags — create tag (409 on duplicate)
  - PUT /api/watchlist/entries/[id]/tags — atomically replace tag set for an entry
affects: [05-watchlist-ui, future watchlist features]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "auth-Zod-Prisma route pattern: getSession → safeParse → prisma operation → typed error handling"
    - "P2002 unique constraint catch: typeof error check with 'code' in error guard for Prisma errors"
    - "stock.upsert before watchlistEntry.create to satisfy FK constraint"
    - "prisma.$transaction([deleteMany, createMany]) for atomic tag set replacement"
    - "deleteMany with ownership filter for no-throw delete (204 always)"

key-files:
  created:
    - src/app/api/watchlist/entries/route.ts
    - src/app/api/watchlist/entries/[id]/route.ts
    - src/app/api/watchlist/tags/route.ts
    - src/app/api/watchlist/entries/[id]/tags/route.ts
  modified: []

key-decisions:
  - "deleteMany (not delete) used for DELETE endpoint — avoids throw on missing row, ownership check is built-in via userId filter"
  - "Tag ownership verified before $transaction in PUT tags — prevents cross-user tag assignment silently"
  - "Empty tagIds array handled without DB call to findMany (length 0 check before ownership verify)"

patterns-established:
  - "P2002 unique error catch: typeof/in guard rather than instanceof PrismaClientKnownRequestError (avoids import)"
  - "Atomic tag replacement: $transaction([deleteMany, createMany]) pattern"

requirements-completed: [WTCH-01, WTCH-02]

# Metrics
duration: 2min
completed: 2026-02-25
---

# Phase 5 Plan 01: Watchlist API Routes Summary

**Four REST Route Handlers backing the watchlist: add/remove entries with stock FK upsert, create/list tags, and atomic tag-set replacement via Prisma $transaction**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-25T20:11:24Z
- **Completed:** 2026-02-25T20:12:43Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments
- POST /api/watchlist/entries with stock upsert, auth, Zod validation, and 409 on duplicate ticker
- DELETE /api/watchlist/entries/[id] with ownership-scoped deleteMany (204 regardless of existence)
- GET + POST /api/watchlist/tags with auth and 409 on duplicate tag name per user
- PUT /api/watchlist/entries/[id]/tags atomically replaces tag set using Prisma $transaction with both entry and tag ownership verification

## Task Commits

Each task was committed atomically:

1. **Task 1: Watchlist entry routes (POST add + DELETE remove)** - `edfc44a` (feat)
2. **Task 2: Tag routes (create/list tags + atomic tag assignment)** - `3e42714` (feat)

**Plan metadata:** (docs commit pending)

## Files Created/Modified
- `src/app/api/watchlist/entries/route.ts` - POST add entry: auth, stock upsert, watchlistEntry.create, 409 on P2002
- `src/app/api/watchlist/entries/[id]/route.ts` - DELETE remove entry: auth, ownership-scoped deleteMany, 204
- `src/app/api/watchlist/tags/route.ts` - GET list tags, POST create tag with 409 on duplicate
- `src/app/api/watchlist/entries/[id]/tags/route.ts` - PUT atomic tag replacement: entry ownership, tag ownership, $transaction

## Decisions Made
- Used `deleteMany` (not `delete`) for DELETE endpoint — no throw if row absent, ownership filter built-in
- Verified tag ownership before $transaction to prevent cross-user tag assignment (security)
- Short-circuit empty tagIds array before ownership DB call to avoid unnecessary query

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
None

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- All four route handlers are live and compile cleanly
- Watchlist UI (05-02 and beyond) can consume these endpoints directly
- GET /api/watchlist/entries (list) is handled by RSC page — not implemented here per plan spec

---
*Phase: 05-watchlist*
*Completed: 2026-02-25*
