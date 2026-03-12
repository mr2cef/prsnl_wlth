---
gsd_state_version: 1.0
milestone: v2.3
milestone_name: Deploy & Containerize
status: planning
stopped_at: "22-02: Auth gate - Docker daemon not running, awaiting user action"
last_updated: "2026-03-12T21:16:57.754Z"
last_activity: 2026-03-12 — Roadmap created for v2.3
progress:
  total_phases: 2
  completed_phases: 1
  total_plans: 2
  completed_plans: 2
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-03-12)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Phase 22 — Docker Image & Build Infrastructure

## Current Position

Phase: 22 of 23 (Docker Image & Build Infrastructure)
Plan: — of — (not yet planned)
Status: Ready to plan
Last activity: 2026-03-12 — Roadmap created for v2.3

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0 (this milestone)
- Average duration: —
- Total execution time: —

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| — | — | — | — |
| Phase 22 P01 | 2 | 2 tasks | 5 files |

## Accumulated Context

### Decisions

Key research findings that affect implementation:
- Use `node:24-slim` (Debian) for all Dockerfile stages — Alpine's musl libc is incompatible with `better-sqlite3`
- `NEXT_PUBLIC_APP_URL` bakes into the JS bundle at build time — must be passed as Docker build ARG, not runtime env
- Move `prisma` from `devDependencies` to `dependencies` so `prisma migrate deploy` is available in runner stage
- Use named Docker volume (not bind mount) for SQLite — Docker manages ownership, no UID mismatch
- Existing `scripts/seed-admin.ts` can be called from entrypoint directly (already idempotent, uses `auth.api.createUser()`)
- `BETTER_AUTH_URL` is currently hardcoded in `src/lib/auth.ts` — must be changed to read from `process.env.BETTER_AUTH_URL`
- Three explicit COPY commands needed in runner stage: `.next/standalone`, `.next/static`, and `public/`
- [Phase 22]: getTrustedOrigins() throws at module load if BETTER_AUTH_URL missing in production — fail-fast prevents silent misconfiguration
- [Phase 22]: prisma and dotenv moved to dependencies so prisma migrate deploy works in runner stage without devDependencies

### Pending Todos

8 pending todos (see `.planning/todos/pending/`)

### Blockers/Concerns

8 pending todos (see `.planning/todos/pending/`)

## Session Continuity

Last session: 2026-03-12T21:16:57.751Z
Stopped at: 22-02: Auth gate - Docker daemon not running, awaiting user action
Resume file: None
