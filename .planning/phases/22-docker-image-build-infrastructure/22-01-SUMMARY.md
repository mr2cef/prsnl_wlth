---
phase: 22-docker-image-build-infrastructure
plan: 01
subsystem: infra
tags: [docker, next.js, standalone, auth, prisma, dotenv, seed]

# Dependency graph
requires: []
provides:
  - next.js standalone output mode enabled
  - environment-driven auth trustedOrigins via BETTER_AUTH_URL
  - mustChangePassword flag on Docker admin seed
  - prisma and dotenv in production dependencies
  - .dockerignore with correct build context exclusions
affects: [22-docker-image-build-infrastructure]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - getTrustedOrigins() function reads BETTER_AUTH_URL in production, falls back to localhost in development
    - Throws at module load if BETTER_AUTH_URL is missing in production (fail-fast)

key-files:
  created:
    - .dockerignore
  modified:
    - next.config.ts
    - src/lib/auth.ts
    - scripts/seed-admin.ts
    - package.json

key-decisions:
  - "getTrustedOrigins() throws at module load (not request time) if BETTER_AUTH_URL missing in production — fail-fast prevents silent misconfiguration"
  - "prisma and dotenv moved to dependencies so prisma migrate deploy works in runner stage without devDependencies installed"
  - ".dockerignore kept minimal and specific — only node_modules, .next, dev.db, .env, .env.local, .git, .planning"

patterns-established:
  - "Env-driven config pattern: isDev check first, then env var read, throw if missing in production"

requirements-completed: [DOCK-03, DEPL-04]

# Metrics
duration: 2min
completed: 2026-03-12
---

# Phase 22 Plan 01: Docker Build Prerequisites Summary

**Next.js standalone output enabled, auth origins env-driven via BETTER_AUTH_URL, prisma/dotenv promoted to production dependencies, and .dockerignore created — codebase ready for Dockerfile authoring**

## Performance

- **Duration:** ~2 min
- **Started:** 2026-03-12T21:09:17Z
- **Completed:** 2026-03-12T21:11:40Z
- **Tasks:** 2
- **Files modified:** 5 (next.config.ts, src/lib/auth.ts, scripts/seed-admin.ts, package.json, .dockerignore created)

## Accomplishments

- Added `output: "standalone"` to next.config.ts — confirmed by `.next/standalone/` directory presence after build
- Replaced hardcoded `trustedOrigins` array with `getTrustedOrigins()` function that throws at module load if `BETTER_AUTH_URL` is missing in production
- Added `mustChangePassword: true` to `prisma.user.create()` in seed-admin.ts for consistency with admin-created users
- Moved `prisma` and `dotenv` from devDependencies to dependencies so `prisma migrate deploy` is available in runner stage
- Created `.dockerignore` excluding node_modules, .next, dev.db, .env, .env.local, .git, .planning

## Task Commits

Each task was committed atomically:

1. **Task 1: Enable standalone output and fix auth trustedOrigins** - `d46a222` (feat)
2. **Task 2: Update seed script, move dependencies, create .dockerignore** - `bd95a77` (feat)

## Files Created/Modified

- `next.config.ts` - Added `output: "standalone"` as first property
- `src/lib/auth.ts` - Added `getTrustedOrigins()` function, replaced hardcoded array
- `scripts/seed-admin.ts` - Added `mustChangePassword: true` to user create data
- `package.json` - Moved prisma and dotenv from devDependencies to dependencies
- `.dockerignore` - New file with build context exclusions

## Decisions Made

- `getTrustedOrigins()` throws at module load time (not request time) if `BETTER_AUTH_URL` is missing in production. This is a deliberate fail-fast choice — the server won't start with silent misconfiguration.
- The function uses `process.env.NODE_ENV === "development" || !process.env.NODE_ENV` to detect dev mode, matching typical Next.js behavior where NODE_ENV may be unset in test environments.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None. Build succeeded and all 114 tests passed after changes.

## User Setup Required

None - no external service configuration required in this plan. (BETTER_AUTH_URL will be required at runtime in production, documented in Dockerfile phase.)

## Next Phase Readiness

- All source-level prerequisites for Docker containerization are complete
- Ready to author the Dockerfile (next plan in phase 22)
- The `.next/standalone/` directory structure is confirmed — Dockerfile can copy `server.js`, `.next/standalone/`, `.next/static/`, and `public/`

## Self-Check: PASSED

- FOUND: next.config.ts (output: "standalone" added)
- FOUND: src/lib/auth.ts (getTrustedOrigins function added)
- FOUND: scripts/seed-admin.ts (mustChangePassword: true added)
- FOUND: .dockerignore (created with correct exclusions)
- FOUND: 22-01-SUMMARY.md
- FOUND commit d46a222 (Task 1)
- FOUND commit bd95a77 (Task 2)

---
*Phase: 22-docker-image-build-infrastructure*
*Completed: 2026-03-12*
