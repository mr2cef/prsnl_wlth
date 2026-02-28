---
phase: 01-foundation
plan: "04"
subsystem: api
tags: [next-js, prisma, better-auth, zod, depot, crud, visibility, ownership]

# Dependency graph
requires:
  - phase: 01-01
    provides: "Prisma schema with Depot model (ownerId, isPublic, currency fields)"
  - phase: 01-02
    provides: "Better Auth server instance (auth.api.getSession), Prisma singleton"
provides:
  - "GET /api/depots — returns own depots + other users' public depots with OR visibility filter"
  - "POST /api/depots — creates depot (isPublic=false default), validates name 1-100 chars"
  - "GET /api/depots/[id] — returns depot if owner or public; 404 for private non-owner access"
  - "PATCH /api/depots/[id] — owner-only update for name/description/isPublic/currency"
  - "DELETE /api/depots/[id] — owner-only delete with 204 response"
  - "All 5 endpoints return 401 for unauthenticated requests"
affects: [03-depot-core, 05-analytics, 06-watchlist]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Privacy-correct 404 pattern: private depot accessed by non-owner returns 404, never 403 — existence not revealed"
    - "Next.js 16 async params: type RouteParams = { params: Promise<{ id: string }> }; await params in all handlers"
    - "Ownership split for reads vs writes: reads use OR [ownerId, isPublic], writes use ownerId-only filter"
    - "Prisma _count include: { select: { transactions: true } } for transaction count without fetching records"

key-files:
  created:
    - "src/app/api/depots/route.ts"
    - "src/app/api/depots/[id]/route.ts"
  modified: []

key-decisions:
  - "Private depot non-owner access returns 404 not 403 — do not reveal depot existence (DEPOT-02 privacy requirement)"
  - "Write operations (PATCH, DELETE) use ownerId-only filter — isPublic never grants write access"
  - "New depots default to isPublic=false regardless of request body — must explicitly set true via PATCH"

patterns-established:
  - "Auth gate pattern: await auth.api.getSession({ headers: request.headers }) at top of every route handler"
  - "Zod validation at API boundary: CreateDepotSchema / UpdateDepotSchema before any DB write"
  - "Owner check before write: findFirst({ where: { id, ownerId: session.user.id } }) returns null for non-owner"

requirements-completed: [DEPOT-01, DEPOT-02, DEPOT-03, DEPOT-04]

# Metrics
duration: 5min
completed: 2026-02-22
---

# Phase 1 Plan 4: Depot REST API Summary

**Full depot CRUD with Zod validation, ownership enforcement, and privacy-correct 404 for private depot access by non-owners — no 403 responses that reveal existence**

## Performance

- **Duration:** 5 min
- **Started:** 2026-02-22T21:33:24Z
- **Completed:** 2026-02-22T21:38:51Z
- **Tasks:** 2
- **Files modified:** 2

## Accomplishments
- GET /api/depots uses OR visibility filter: own depots (public+private) plus other users' public depots only
- POST /api/depots creates depots with isPublic=false default, Zod validation (name 1-100 chars, currency 3 chars)
- GET/PATCH/DELETE /api/depots/[id] with proper ownership enforcement and privacy-correct 404 on private non-owner access
- All 5 endpoints return 401 for unauthenticated requests; build passes cleanly (pnpm build confirmed)
- Next.js 16 async params pattern applied: `await params` in all [id] handlers

## Task Commits

Each task was committed atomically:

1. **Task 1: Depot list and create endpoint (GET /api/depots, POST /api/depots)** - `f228530` (feat)
2. **Task 2: Single depot CRUD (GET/PATCH/DELETE /api/depots/[id])** - `ed95287` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `src/app/api/depots/route.ts` - GET (list with OR visibility filter) and POST (create with Zod validation, isPublic=false)
- `src/app/api/depots/[id]/route.ts` - GET (owner+public read), PATCH (owner-only update), DELETE (owner-only, 204)

## Decisions Made
- **Privacy-correct 404:** Private depot accessed by non-owner returns 404 (not 403). Returning 403 would reveal the depot exists — a privacy leak.
- **Write access ownerId-only:** PATCH and DELETE use `findFirst({ where: { id, ownerId: session.user.id } })` without any isPublic check — public status never grants write access.
- **isPublic=false on creation:** Depot creation always sets `isPublic: false` regardless of request body. Visibility can only be changed explicitly via PATCH.

## Deviations from Plan

None - plan executed exactly as written. The Turbopack dev server had a crash bug (dash_map_multi equal keys panic) so verification was done against the production build (`pnpm build` + `pnpm start`) instead of `pnpm dev`, but all endpoints behaved correctly.

## Issues Encountered
- Next.js 16 Turbopack dev server crashed with `get_multiple_mut was called with equal keys` panic when the new [id] route was compiled — known Turbopack bug unrelated to the code. Switched to `pnpm build` + `pnpm start` for verification; build succeeded and all 5 endpoints returned correct status codes.

## User Setup Required
None - depot endpoints use the existing SQLite database and Better Auth session. No external service configuration required.

## Next Phase Readiness
- Full depot CRUD API operational — depot create/read/update/delete from any authenticated client
- Visibility enforcement at DB query level — safe to expose depots in UI without additional filtering
- DEPOT-01 through DEPOT-04 requirements satisfied
- Ready for Phase 1 Plan 5: login page UI

---
*Phase: 01-foundation*
*Completed: 2026-02-22*

## Self-Check: PASSED

- FOUND: src/app/api/depots/route.ts
- FOUND: src/app/api/depots/[id]/route.ts
- FOUND: .planning/phases/01-foundation/01-04-SUMMARY.md
- FOUND commit: f228530 (Task 1 — GET/POST /api/depots)
- FOUND commit: ed95287 (Task 2 — GET/PATCH/DELETE /api/depots/[id])
- VERIFIED: Unauthenticated GET /api/depots returns 401
- VERIFIED: Unauthenticated POST /api/depots returns 401
- VERIFIED: Unauthenticated GET /api/depots/[id] returns 401
- VERIFIED: Unauthenticated PATCH /api/depots/[id] returns 401
- VERIFIED: Unauthenticated DELETE /api/depots/[id] returns 401
- VERIFIED: pnpm tsc --noEmit passes (0 errors)
- VERIFIED: pnpm build succeeds with both routes listed as dynamic
