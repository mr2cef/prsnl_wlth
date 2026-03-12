# Phase 22: Docker Image & Build Infrastructure - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Build a multi-stage Docker image that produces a working Next.js standalone app. On container start, migrations run automatically, a default admin user is seeded on first start, and the app serves on port 3000. Includes Dockerfile, .dockerignore, entrypoint script, and the `output: "standalone"` config change.

</domain>

<decisions>
## Implementation Decisions

### Data storage strategy
- Named Docker volume (Docker-managed) — no bind mount
- Fixed path `/data/dev.db` inside container — `DATABASE_URL=file:/data/dev.db` set in compose
- Data persists by default across `docker compose down` — only destroyed with `-v` flag
- Document manual backup via `docker cp` or `docker compose exec` in README

### Entrypoint behavior
- Log key steps: "Running migrations...", "Seeding admin...", "Starting server on :3000"
- Not silent, not full verbose — just enough to debug
- `set -e` in entrypoint — container exits with error if migration or seed fails
- Assume DB is available (SQLite is local file, no network wait needed)

### Admin seed on first start
- Reuse existing `scripts/seed-admin.ts` — already idempotent (checks for existing admin)
- Set `mustChangePassword: true` on the default admin user — consistent with admin-created users
- Runs on every container start but is a no-op after first successful seed

### Claude's Discretion
- Auth `trustedOrigins` fix approach (env-based vs auto-detect from BETTER_AUTH_URL)
- Port / network configuration (fixed 3000 or configurable)
- Dockerfile stage structure and base image details
- How to make `prisma` CLI available in runner stage (move to deps vs copy from builder)
- Whether to compile seed-admin.ts to JS in builder or ship tsx in runner

</decisions>

<specifics>
## Specific Ideas

- User wants `git clone → docker compose up` to be the entire deployment story
- Default admin credentials documented in README: `admin@depot.local` / `admin1234`
- Data must survive container restarts — this is a non-negotiable

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scripts/seed-admin.ts`: Already idempotent admin seeder using Prisma directly with scrypt password hashing. Needs `mustChangePassword: true` added to the user create call.
- `prisma/migrations/`: 8 existing migrations ready for `prisma migrate deploy`
- `.env.example`: Template for env vars — needs Docker-specific updates

### Established Patterns
- `DATABASE_URL` uses `file:` prefix, stripped by `src/lib/prisma.ts` before passing to better-sqlite3 adapter
- Prisma client generated to custom path `src/generated/prisma/` (not default) — must be explicitly copied in Dockerfile
- `better-sqlite3` is a native addon requiring glibc — Alpine base images are incompatible

### Integration Points
- `next.config.ts`: Add `output: "standalone"` — changes build output structure
- `src/lib/auth.ts:10`: `trustedOrigins` hardcoded to localhost — must read from env for non-localhost deployments
- `package.json`: `prisma` in devDependencies — needs to be available in Docker runner stage for migrations

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 22-docker-image-build-infrastructure*
*Context gathered: 2026-03-12*
