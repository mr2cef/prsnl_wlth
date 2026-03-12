---
phase: 22-docker-image-build-infrastructure
plan: 02
subsystem: infra
tags: [docker, dockerfile, entrypoint, prisma, migrations, seed, standalone]

# Dependency graph
requires:
  - 22-01
provides:
  - Dockerfile with 3-stage multi-stage build
  - entrypoint.sh with migrations, seed, and server start
  - working Docker image (pending build verification)
affects: [22-docker-image-build-infrastructure]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - 3-stage Docker build: deps (npm ci), builder (tsc + next build), runner (standalone)
    - Selective node_modules copy in runner for Prisma 7 + seed dependencies
    - set -e in entrypoint for fail-fast on migration or seed failure

key-files:
  created:
    - Dockerfile
    - entrypoint.sh
  modified: []

key-decisions:
  - "Use node:24-slim for all stages — Alpine musl libc incompatible with better-sqlite3"
  - "Selective node_modules copy in runner includes @noble/hashes and better-sqlite3 for seed-admin script"
  - "NEXT_PUBLIC_APP_URL passed as Docker ARG (build-time baking), auth/DB vars as runtime env"
  - "entrypoint.sh uses exec node server.js for proper signal handling"

requirements-completed: []

# Metrics
duration: pending
completed: 2026-03-12
---

# Phase 22 Plan 02: Dockerfile and Entrypoint Summary

**3-stage Dockerfile and entrypoint.sh created with prisma migrate deploy, admin seeding, and standalone Next.js server start — pending Docker daemon access for build/run verification**

## Performance

- **Duration:** ~5 min (partial — blocked on Docker daemon)
- **Started:** 2026-03-12T21:14:30Z
- **Completed:** 2026-03-12 (partial)
- **Tasks:** 1/3 (Task 2 and 3 require Docker daemon)
- **Files created:** 2 (Dockerfile, entrypoint.sh)

## Accomplishments

- Created `Dockerfile` with 3-stage multi-stage build (deps, builder, runner) — 78 lines
- Used `node:24-slim` across all stages (Alpine incompatible with better-sqlite3 native module)
- Builder stage compiles seed-admin.ts to CommonJS via tsc and runs `npm run build` for Next.js standalone
- Runner stage performs selective node_modules copy for Prisma 7 runtime deps including `effect`, `fast-check`, `pure-rand`, `jiti`, `c12`, `pathe`, `valibot`, `confbox`, `ohash`, `chokidar`, `picomatch`, `destr`, `defu`
- Added `@noble/hashes` and `better-sqlite3` to selective copy (required by seed-admin.js)
- Created `entrypoint.sh` with `set -e`, `npx prisma migrate deploy`, `node scripts/dist/seed-admin.js`, and `exec node server.js`

## Task Commits

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | Create Dockerfile and entrypoint.sh | 6b64e3a | Dockerfile, entrypoint.sh |
| 2 | Verify Docker image (blocked — auth gate) | — | — |
| 3 | End-to-end browser verification (checkpoint) | — | — |

## Files Created/Modified

- `Dockerfile` — 3-stage multi-stage build; 78 lines
- `entrypoint.sh` — startup script with migrations, seed, exec node server.js

## Decisions Made

- node:24-slim used for all stages — Alpine's musl libc is incompatible with better-sqlite3 (native .node binding)
- Selective node_modules copy in runner stage (not full node_modules) to keep image lean
- `@noble/hashes` and `better-sqlite3` added to selective copy since seed-admin.ts uses them directly
- `NEXT_PUBLIC_APP_URL` as Docker build ARG because it bakes into JS bundle at build time
- `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `DATABASE_URL` are runtime env vars — not in Dockerfile

## Deviations from Plan

### Authentication Gate

**Docker daemon not running** — Docker service is installed but not active (`systemctl status docker` shows inactive). The `martin` user is not in the docker group and sudo requires a password that isn't available non-interactively.

- **Found during:** Task 1 verification
- **Impact:** Cannot run `docker build` or `docker run` to verify the image
- **Resolution required:** User must start Docker daemon (`sudo systemctl start docker`) and add user to docker group, or run the build commands manually

## Auth Gates Encountered

**Gate 1: Docker daemon not running**
- **During task:** Task 1 verification (and blocks Task 2 and 3)
- **What was needed:** Docker daemon running with user access
- **Status:** Awaiting user action — see checkpoint message

## Self-Check: PARTIAL

- FOUND: Dockerfile (78 lines, 3 stages, prisma migrate deploy pattern, ENTRYPOINT ./entrypoint.sh)
- FOUND: entrypoint.sh (11 lines, set -e, npx prisma migrate deploy, node scripts/dist/seed-admin.js, exec node server.js)
- FOUND commit 6b64e3a (Task 1)
- MISSING: docker build verification (Docker daemon not accessible)
- MISSING: docker run verification (Docker daemon not accessible)

---
*Phase: 22-docker-image-build-infrastructure*
*Completed: 2026-03-12 (partial — pending Docker verification)*
