# Project Research Summary

**Project:** Depot Manager — v2.3 Deploy & Containerize
**Domain:** Docker containerization of existing Next.js 16 + Prisma 7 + SQLite app
**Researched:** 2026-03-12
**Confidence:** HIGH

## Executive Summary

This is a well-understood containerization milestone with a narrow, clearly-defined scope: take an already-working Next.js 16 + Prisma 7 + better-sqlite3 app and make it deployable via `docker compose up`. No new npm packages are needed. The work is entirely infrastructure: a Dockerfile, docker-compose.yml, an entrypoint script, a seed script, and minor config changes to three existing files. Research found mature, official documentation covering every pattern needed, with high confidence across all four research areas.

The recommended approach is a three-stage Dockerfile (deps / builder / runner) using `node:24-slim` (Debian) as the base image, Next.js `output: "standalone"` for a minimal image (~150-200 MB vs ~1 GB), and a shell entrypoint script that runs `prisma migrate deploy` then the admin seed before starting `node server.js`. SQLite persistence is achieved via a named Docker volume at `/data/prod.db`. The entire deployment becomes `git clone → cp .env.example .env → edit .env → docker compose up -d`. The key architectural decision — SQLite over a relational DB — is already made and correct at this user scale.

The principal risks are implementation-time mistakes in the Dockerfile: the musl/glibc incompatibility between `better-sqlite3` and Alpine images, missing static asset copies from the standalone build, and secrets leaking into image layers via `.env`. All three are well-documented and are caught by a post-build verification checklist. One non-obvious complication specific to this codebase: `NEXT_PUBLIC_APP_URL` is baked into the JS bundle at build time (not runtime), meaning the production URL must be passed as a Docker build ARG. This must be handled explicitly and documented for deployers.

---

## Key Findings

### Recommended Stack

No new npm packages are required for this milestone. The entire stack (Next.js, Prisma, better-sqlite3, tsx, shadcn/ui, Better Auth) is already installed. The additions are infrastructure-only: Docker files and minor configuration changes.

**Core technologies:**
- `node:24-slim` (Debian): base image for all three Dockerfile stages — mandatory, non-negotiable. Alpine's musl libc is binary-incompatible with `better-sqlite3`, which is compiled against glibc. The `better-sqlite3` maintainer explicitly confirms Debian slim is the correct choice.
- `output: "standalone"` in next.config.ts: one-line change that reduces the Docker image from ~1 GB to ~150-200 MB by bundling only actually-imported modules via Next.js file tracing. Required before writing the Dockerfile.
- Multi-stage Dockerfile (deps / builder / runner): standard pattern from the official Next.js Docker example. Separates install, build, and runtime concerns for clean layer caching.
- `docker-compose.yml` with named volume and env passthrough: one-liner deployment with `restart: unless-stopped`. SQLite persists in a named Docker volume at `/data/prod.db`.
- `entrypoint.sh`: shell script with `set -e` that runs `prisma migrate deploy`, then the admin seed, then `exec node server.js`. The `exec` is mandatory for proper SIGTERM forwarding to Node as PID 1.

**Critical version notes:**
- Prisma 7 removed automatic seeding — the seed must be called explicitly in the entrypoint script (not via `prisma db seed` unless configured in package.json).
- The `prisma` CLI is currently in `devDependencies`. It must be moved to `dependencies` or explicitly copied from the builder stage into the runner stage, because `prisma migrate deploy` runs at container startup.
- Next.js 16 standalone output does NOT include `public/` or `.next/static/` — both must be copied explicitly in the runner stage alongside `.next/standalone/`.

### Expected Features

All v2.3 features are P1 (required for launch). There are no v2.3 features to defer — the scope is already minimal.

**Must have (table stakes):**
- Multi-stage Dockerfile with non-root user — industry standard; single-stage images are 900MB+ and run as root
- `output: "standalone"` in next.config.ts — required by the Dockerfile structure
- docker-compose.yml with named volume, env passthrough, port 3000, and `restart: unless-stopped` — the one-liner that justifies the milestone
- Volume-mounted SQLite — without this, every container restart destroys all user data
- `prisma migrate deploy` at container startup — idempotent, production-safe schema management
- `.dockerignore` — prevents secrets and dev artifacts from entering the build context
- `.env.example` updated with Docker-specific vars, notes, and `ADMIN_EMAIL`/`ADMIN_PASSWORD` entries

**Should have (zero-config self-hosting differentiators):**
- Auto-seed admin user reading `ADMIN_EMAIL`/`ADMIN_PASSWORD` from env — eliminates the chicken-and-egg problem (app starts, no one can log in). Must use `auth.api.createUser()` to ensure correct Better Auth password hashing.
- Graceful entrypoint script with `exec` for proper signal handling
- HEALTHCHECK in Dockerfile — lets Docker know when the app is actually ready to serve traffic
- README deployment section — fresh-clone-to-running step by step

**Defer (v2.x+):**
- Litestream sidecar for SQLite backup to S3/B2 — add when users report fear of data loss
- Caddy/nginx in compose for TLS termination — add when HTTPS is needed without a host-level reverse proxy
- Multi-arch builds (amd64 + arm64) — relevant for ARM VPS; requires CI matrix
- GitHub Actions for automated image builds — when manual build becomes friction

### Architecture Approach

The architecture is a three-stage Docker build producing a minimal runner image. The runner stage contains only the standalone Next.js server, static assets, public files, Prisma migration files, the Prisma CLI (for entrypoint migrations), and the seed script. SQLite lives outside the container in a named Docker volume. The entrypoint script is the single orchestration point: migrate, seed, start. No sidecar processes, no reverse proxy in scope.

**Major components:**

1. **Dockerfile** — Three stages: `deps` (npm ci, cached until lockfile changes), `builder` (prisma generate + next build → .next/standalone/), `runner` (assembles minimal image with non-root user and entrypoint)
2. **entrypoint.sh** — Runs at every container start: `prisma migrate deploy` (idempotent), admin seed (idempotent via DB check), `exec node server.js` (PID 1 for signal handling)
3. **docker-compose.yml** — Wires everything together: build reference, port 3000, named volume at `/data`, env vars from host `.env` file, `restart: unless-stopped`
4. **prisma/seed.ts** (new file) — Reads `ADMIN_EMAIL`/`ADMIN_PASSWORD` from env. Uses `auth.api.createUser()` (not raw Prisma) to ensure correct password hashing. Queries for existing admin first (idempotent). Sets `mustChangePassword: true` matching the existing admin panel flow.
5. **next.config.ts** (modified) — Adds `output: "standalone"`. One-line change, large impact.
6. **Named Docker volume** — Docker-managed volume at `/data/prod.db`. Survives container lifecycle events, no UID mismatch risk.

**Dependency chain (must be sequential in Dockerfile):**
`npm ci` → `prisma generate` → `next build` → runner assembly → container start → `prisma migrate deploy` → seed → `node server.js`

**Build cache optimization:** Stage 1 (deps) is cached after first build. Subsequent builds skip `npm ci` unless `package-lock.json` changes. Source code changes only trigger Stage 2 and Stage 3.

### Critical Pitfalls

1. **Alpine base image crashes at startup** — `better-sqlite3` is a glibc native addon; Alpine uses musl libc. Container starts, imports Prisma, adapter loads `better-sqlite3.node`, process crashes with "Exec format error." Prevention: use `node:24-slim` (Debian) for all stages. This is the first Dockerfile decision.

2. **Missing static assets** — `output: "standalone"` intentionally omits `public/` and `.next/static/`. App boots without error but browser renders blank/unstyled with 404s for all JS/CSS. Prevention: three explicit COPY commands in the runner stage: `.next/standalone`, `.next/static`, and `public/` separately.

3. **`NEXT_PUBLIC_APP_URL` baked with wrong URL** — `NEXT_PUBLIC_*` vars are inlined into JS bundles at `next build` time. Docker `environment:` keys are runtime-only and have no effect on the build. If the production URL is not passed as a Docker build ARG, auth callbacks point to `localhost:3000`. Prevention: add `ARG NEXT_PUBLIC_APP_URL` + `ENV NEXT_PUBLIC_APP_URL` in the Dockerfile builder stage; pass via `build: args:` in compose.

4. **Prisma CLI missing in runner stage** — `prisma` is in `devDependencies`, so the runner stage doesn't have it. Entrypoint fails with "command not found" before migrations run. Prevention: move `prisma` to `dependencies`, OR explicitly copy `node_modules/prisma` and `node_modules/@prisma` from the builder stage. Moving to `dependencies` is simpler.

5. **Relative `DATABASE_URL` losing data on restart** — Current `.env` has `DATABASE_URL="file:./dev.db"`. In Docker this resolves to `/app/dev.db` inside the container filesystem — destroyed on every container removal. Prevention: use an absolute path pointing into the named volume: `file:/data/prod.db`. Set this directly in docker-compose.yml `environment:` (not from `.env`) so it's always correct.

6. **Secrets baked into the image** — `COPY . .` without a `.dockerignore` copies `.env` into the image. `docker history` exposes `BETTER_AUTH_SECRET`. Prevention: create `.dockerignore` first, before writing the Dockerfile.

7. **SQLite WAL journal files require directory write access** — SQLite creates `.db-wal` and `.db-shm` files alongside the main database file. The volume must mount the containing directory, not just the file. Prevention: `DATABASE_URL=file:/data/prod.db` with volume mounted at `/data/` (correct). Never mount just the `.db` file itself.

---

## Implications for Roadmap

The entire v2.3 milestone has clear sequential dependencies. All work is in a single domain (Docker infrastructure). A two-phase structure is natural: build the image first, then wire up the compose deployment and validate end-to-end.

### Phase 1: Dockerfile & Build Infrastructure

**Rationale:** Everything depends on the Dockerfile. The standalone output config, the multi-stage build, the entrypoint script, the seed script, and the static asset copies must all be correct before docker-compose.yml can work. Build the image first, verify it locally, then move to deployment wiring.

**Delivers:** A working Docker image that can be built with `docker build .` and started correctly, with migrations running, admin seeded, and the app serving on port 3000.

**Addresses:**
- `output: "standalone"` in next.config.ts
- `prebuild: prisma generate` in package.json scripts
- Multi-stage Dockerfile (deps / builder / runner) using `node:24-slim`
- `entrypoint.sh` (migrate + seed + exec node) with `set -e`
- `prisma/seed.ts` using `auth.api.createUser()` pattern, idempotent
- `package.json` update: `prisma.seed` config, move `prisma` to `dependencies`
- `.dockerignore` (created first)
- `NEXT_PUBLIC_APP_URL` as Docker build ARG
- `BETTER_AUTH_URL` changed to read from `process.env.BETTER_AUTH_URL` in `src/lib/auth.ts`

**Avoids:** Alpine base image pitfall (specify `node:24-slim` in Dockerfile comments), missing static assets pitfall (three-COPY checklist), secrets-in-image pitfall (`.dockerignore` first).

**Research flag:** Standard patterns with well-documented official examples. No additional research needed. Use the official `vercel/next.js/examples/with-docker` as the Dockerfile reference template.

---

### Phase 2: Compose Deployment & End-to-End Validation

**Rationale:** Once the image builds and starts correctly in isolation, wire it into docker-compose.yml with the named volume, env passthrough, and health check. Then validate the full deployment story: clone, configure, run, survive restart.

**Delivers:** A complete `docker compose up -d` deployment with persistent SQLite, auto-migrated schema, auto-seeded admin, and documented setup steps. The deployment story is fully validated.

**Addresses:**
- `docker-compose.yml` (named volume, env file passthrough, port 3000, `restart: unless-stopped`, build ARG passthrough)
- Named Docker volume for SQLite at `/data/prod.db`
- `HEALTHCHECK` in Dockerfile
- `.env.example` updated with all Docker-specific vars and notes
- README deployment section (git clone → .env setup → docker compose up)
- `.gitignore` update (add `data/` directory if using bind mount approach)
- Verification: `docker compose down && docker compose up` retains data; migrations run on restart; admin login works on fresh container

**Avoids:** Relative `DATABASE_URL` pitfall (absolute path in compose), UID permissions pitfall (named volume over bind mount), NEXT_PUBLIC build-time pitfall (documented in README with explicit note about rebuild requirement when hostname changes).

**Research flag:** Standard patterns. No additional research needed. Docker Compose v2 syntax is stable and fully documented.

---

### Phase Ordering Rationale

- **Image before compose:** The Dockerfile produces the artifact; compose consumes it. Debugging a broken image is faster without compose layered on top.
- **Seed script in Phase 1:** Seed correctness (using `auth.api.createUser()` not raw Prisma) is the subtlest implementation requirement in this milestone. It should be validated early.
- **Validation in Phase 2:** End-to-end verification (restart data persistence, migrations on fresh DB, health check response, auth callback URLs) requires compose. This is the correct final gate before declaring the milestone complete.

### Research Flags

Both phases use standard, well-documented patterns with official references:

- **Phase 1 (Dockerfile):** Official `next.js/examples/with-docker` is the direct reference. Use the "looks done but isn't" checklist from PITFALLS.md as a post-build gate. No additional research phase needed.
- **Phase 2 (Compose + Validation):** Docker Compose v2 syntax is stable. Volume and env passthrough are standard. No novel territory. No additional research phase needed.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | No new packages. All Docker-specific decisions (base image, standalone output, entrypoint pattern) verified against official Next.js docs, official Prisma docs, and `better-sqlite3` maintainer statements. |
| Features | HIGH | Feature scope is narrow and well-defined. Codebase inspection confirmed exact state of existing files (no `output: standalone`, no `Dockerfile`, no seed script at `prisma/seed.ts`, `prisma` in devDeps, `BETTER_AUTH_URL` hardcoded in `auth.ts`). |
| Architecture | HIGH | Three-stage Dockerfile with entrypoint is the standard, documented pattern. Component boundaries and data flow are clear. The custom Prisma output path at `src/generated/prisma/` is handled by Next.js file tracing (verified in official docs), with explicit copy as a safety fallback. |
| Pitfalls | HIGH | 10 pitfalls documented, all with official source confirmation or codebase analysis. Several are specific to this codebase's configuration (custom Prisma output path, `better-sqlite3` glibc dependency, `NEXT_PUBLIC_APP_URL` build-time baking, existing relative `DATABASE_URL`). |

**Overall confidence:** HIGH

### Gaps to Address

- **`BETTER_AUTH_URL` hardcoded in `src/lib/auth.ts`:** Feature research identifies this as hardcoded to localhost and requiring a change to read from `process.env.BETTER_AUTH_URL`. This is a required code change, not just a config change. Must be included in Phase 1 task list explicitly.

- **Prisma custom output path in runner stage:** Next.js file tracing should include `src/generated/prisma/` automatically because it is in `src/`, but requires build-time verification. After adding `output: "standalone"` and running `npm run build` locally, confirm the generated client is present in `.next/standalone/`. Add an explicit `COPY --from=builder /app/src/generated ./src/generated` to the runner stage as a safety measure regardless of what tracing finds.

- **Named volume vs bind mount decision:** STACK.md recommends a named volume; ARCHITECTURE.md diagrams a bind mount (`./data:/data`). Research recommends named volumes for production (Docker manages ownership, no UID mismatch). This decision should be made explicit in Phase 2 and documented consistently across the Dockerfile, compose, and README. Named volume is the recommendation.

- **Seed script location (`prisma/seed.ts` vs `scripts/seed-admin.ts`):** FEATURES.md describes creating `prisma/seed.ts` as a new file called via Prisma's seed convention. The codebase already has `scripts/seed-admin.ts` which is idempotent and uses the correct `auth.api.createUser()` pattern. Clarify in Phase 1 planning: the entrypoint can invoke `scripts/seed-admin.ts` directly (simpler), or a new `prisma/seed.ts` can be created that delegates to it (more conventional). Either works; pick one approach and be consistent.

---

## Sources

### Primary (HIGH confidence)

- [Next.js Deploying docs](https://nextjs.org/docs/app/getting-started/deploying) — Docker section, standalone output confirmed
- [Next.js output config](https://nextjs.org/docs/app/api-reference/config/next-config-js/output) — standalone behavior, static asset omissions confirmed
- [Next.js with-docker example](https://github.com/vercel/next.js/tree/canary/examples/with-docker) — reference Dockerfile (3-stage, node:24-slim)
- [Prisma Docker guide](https://www.prisma.io/docs/guides/docker) — binary targets, migrate deploy in entrypoint
- [Prisma migrate deploy docs](https://www.prisma.io/docs/orm/prisma-client/deployment/deploy-database-changes-with-prisma-migrate) — production migration workflow
- [Prisma v7 upgrade guide](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7) — v7 removed automatic seeding; must call explicitly
- [better-sqlite3 Alpine discussion](https://github.com/WiseLibs/better-sqlite3/discussions/1270) — maintainer confirms glibc/musl incompatibility; Debian slim is the fix
- Codebase inspection (2026-03-12): `next.config.ts`, `src/lib/auth.ts`, `src/lib/actions/admin.ts`, `.env.example`, `package.json`, `prisma/schema.prisma`, `scripts/seed-admin.ts`

### Secondary (MEDIUM confidence)

- [Next.js + Prisma in Docker — blog.jonrshar.pe, Dec 2024](https://blog.jonrshar.pe/2024/Dec/24/nextjs-prisma-docker.html) — entrypoint pattern confirmation
- [Prisma Discussion #28759](https://github.com/prisma/prisma/discussions/28759) — selective node_modules copy for runner stage
- [GitHub: Next.js NEXT_PUBLIC build-time vs runtime](https://github.com/vercel/next.js/discussions/17641) — build ARG required for NEXT_PUBLIC vars
- [oneuptime.com Next.js standalone Docker guide 2026](https://oneuptime.com/blog/post/2026-02-17-how-to-build-a-docker-image-for-a-nextjs-application-with-standalone-output-and-deploy-to-cloud-run/view) — current standalone pattern confirmed

### Tertiary (LOW confidence)

- None — no findings in this milestone depend on low-confidence sources.

---

*Research completed: 2026-03-12*
*Ready for roadmap: yes*
