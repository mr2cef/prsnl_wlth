# Phase 22: Docker Image & Build Infrastructure - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Build a multi-stage Docker image that produces a working Next.js standalone app. On container start, migrations run automatically, a default admin user is seeded on first start, and the app serves on port 3000. Includes Dockerfile, .dockerignore, entrypoint script, the `output: "standalone"` config change, and the trustedOrigins fix in auth.ts.

</domain>

<decisions>
## Implementation Decisions

### Data storage strategy
- Claude's discretion on named volume vs bind mount (context: small VPS deployment)
- Data persists by default across `docker compose down` — only destroyed with `-v` flag
- Document manual backup via `docker cp` in README

### Entrypoint behavior
- Shell script (entrypoint.sh) — standard Docker pattern
- Log key steps only: "Running migrations...", "Seeding admin...", "Starting server on :3000"
- `set -e` in entrypoint — container exits with error if migration or seed fails
- No wait/health check delay — SQLite is a local file, no network DB to wait for

### Admin seed on first start
- Reuse existing `scripts/seed-admin.ts` — already idempotent (checks for existing admin)
- Add `mustChangePassword: true` on the default admin user — consistent with admin-created users
- Runs on every container start but is a no-op after first successful seed
- Default credentials: `admin@depot.local` / `admin1234`

### trustedOrigins fix
- Read trusted origin from `BETTER_AUTH_URL` env var (not hardcoded)
- Strict mode: only trust what's explicitly configured (no automatic localhost inclusion in production)
- In development (`NODE_ENV=development`), fall back to `http://localhost:3000` and `http://127.0.0.1:3000`
- In production, require `BETTER_AUTH_URL` — fail at `auth.ts` import time if missing
- Validation happens in auth.ts at module load (not in entrypoint)
- This auth.ts change is part of Phase 22 (required for Docker to work on non-localhost)

### Base image & Dockerfile structure
- `node:24-slim` (Debian) for all stages — Alpine's musl libc is incompatible with `better-sqlite3`
- 3 stages: deps → builder → runner
- Target: as small as possible for final image

### Env var strategy
- `NEXT_PUBLIC_APP_URL`: Docker build ARG with default `http://localhost:3000` — override with `--build-arg` for production
- `BETTER_AUTH_SECRET`: Runtime env var, no default — must be set in compose or .env. Document as required.
- `BETTER_AUTH_URL`: Runtime env var — required in production, defaults to localhost in dev
- `FINNHUB_API_KEY`: Optional — app starts without it, Finnhub features just won't work
- `DATABASE_URL`: Set in compose, points to volume-mounted SQLite path

### Prisma in runner stage
- Move `prisma` from devDependencies to dependencies — ensures `prisma migrate deploy` works in production
- Prisma schema/migrations and generated client path — Claude's discretion on what to copy to runner

### Seed script packaging
- Pre-compile `seed-admin.ts` to JS in builder stage — no tsx needed in production runner
- Keep `dotenv.config()` call — harmless if .env doesn't exist, works for both Docker and local dev
- `@noble/hashes` is already in runtime dependencies — no concern for compiled JS in standalone

### Claude's Discretion
- Named volume vs bind mount decision (small VPS context)
- Non-root user in runner stage (security vs simplicity tradeoff)
- Port / network configuration details
- Exact Dockerfile COPY commands for standalone output, static files, public/
- Prisma schema/migrations copy strategy
- Generated Prisma client path handling
- `.env` file vs inline env vars in docker-compose.yml
- `NEXT_PUBLIC_APP_URL` vs `BETTER_AUTH_URL` relationship

</decisions>

<specifics>
## Specific Ideas

- User wants `git clone → docker compose up` to be the entire deployment story
- Default admin credentials documented in README: `admin@depot.local` / `admin1234`
- Data must survive container restarts — this is a non-negotiable
- Target the smallest possible final image
- Hosted on a very small VPS — keep resource usage minimal

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scripts/seed-admin.ts`: Idempotent admin seeder using Prisma directly with scrypt password hashing. Needs `mustChangePassword: true` added to the user create call (line 63-71).
- `prisma/migrations/`: 8 existing migrations ready for `prisma migrate deploy`
- `.env.example`: Template for env vars — needs Docker-specific updates

### Established Patterns
- `DATABASE_URL` uses `file:` prefix, stripped by `src/lib/prisma.ts` before passing to better-sqlite3 adapter
- Prisma client generated to custom path `src/generated/prisma/` (not default) — must be explicitly handled in Dockerfile
- `better-sqlite3` is a native addon requiring glibc — Alpine base images are incompatible
- `next.config.ts` currently has no `output: "standalone"` — must be added

### Integration Points
- `next.config.ts`: Add `output: "standalone"` — changes build output structure
- `src/lib/auth.ts:10`: `trustedOrigins` hardcoded to localhost — rewrite to read from `BETTER_AUTH_URL` env with dev fallback
- `package.json`: Move `prisma` from devDependencies to dependencies
- `package.json`: Move `dotenv` from devDependencies to dependencies (needed by compiled seed script)

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 22-docker-image-build-infrastructure*
*Context gathered: 2026-03-12*
