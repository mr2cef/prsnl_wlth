# Feature Research

**Domain:** Docker deployment and containerization for self-hosted Next.js + Prisma + SQLite app (v2.3)
**Researched:** 2026-03-12
**Confidence:** HIGH

> **Scope note:** This file covers v2.3 features only. All prior features are shipped. Research
> focuses on what is needed for Docker containerization, one-liner deployment, data persistence,
> and zero-config first-run (auto-seeded admin user).

---

## Context: What Already Exists

From codebase inspection as of 2026-03-12:

- `next.config.ts` — No `output: "standalone"` set yet. Must be added.
- `prisma/schema.prisma` — Exists. `prisma/migrations/` directory exists.
- No `prisma/seed.ts` — No seed script exists. Must be created from scratch.
- `package.json` — No `prisma.seed` config. No `db:seed` or `db:migrate` scripts.
- `.env.example` — Exists with: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `FINNHUB_API_KEY`. Needs Docker-specific additions.
- `src/lib/auth.ts` — Better Auth with `admin` plugin. `auth.api.createUser()` is the tested path for user creation.
- `src/lib/actions/admin.ts` — `adminCreateUser` creates user via `auth.api.createUser()` then sets `mustChangePassword: true` on the resulting user. Seed must replicate this exact pattern.
- No `Dockerfile`, no `docker-compose.yml`, no `docker-entrypoint.sh` — all must be created.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features anyone deploying a self-hosted Docker app expects. Missing these = deployment is broken or painful.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Multi-stage Dockerfile | Industry standard for Next.js; single-stage images are 900MB+; standalone cuts to ~230MB | MEDIUM | 3 stages: `deps` (install), `builder` (next build), `runner` (production). Requires `output: "standalone"` in `next.config.ts`. Runner copies `.next/standalone`, `.next/static`, `public/`, and `prisma/`. Runs `node server.js`. |
| Non-root container user | Security baseline — root inside container is a known vulnerability | LOW | `addgroup --system nodejs && adduser --system nextjs`. Set `USER nextjs` before CMD. Standard in all Next.js Docker examples and Vercel's official template. |
| `docker-compose.yml` | One-liner deployment. Without this, user must memorize docker flags. | LOW | Single service. `build: .`, port mapping `3000:3000`, `env_file: .env`, named volume for DB path, restart policy. |
| Volume-mounted SQLite | Data must survive container restarts and image upgrades | LOW | Mount host directory to `/app/data/` inside container. `DATABASE_URL=file:/app/data/prod.db`. Without this, every restart wipes all users, depots, transactions. |
| Prisma migration files in runner stage | `prisma migrate deploy` needs migration history files at runtime | LOW | `COPY prisma ./prisma/` in Dockerfile runner stage. Common omission: only `.next/standalone` is copied, then `migrate deploy` fails at startup. |
| Auto-migrate on startup | Schema must match code on every container start; new migrations must apply automatically | LOW | Entrypoint: `npx prisma migrate deploy` before `node server.js`. This is idempotent — applied only for new migration files, safe to run every time. |
| `.env.example` updated for Docker | Deployer must know every required variable and their Docker-specific values | LOW | Add: `DATABASE_URL=file:/app/data/prod.db`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Update `BETTER_AUTH_URL` note to say "must match your server's public hostname". |
| README deployment section | Fresh-clone-to-running must be documented step by step | LOW | `git clone → cp .env.example .env → edit .env → docker compose up -d`. README rewrite was done in v2.2; this extends it. |

### Differentiators (Elevates to Zero-Config Self-Hosting)

Features that close the gap between "runs in Docker" and "git clone and it just works."

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Auto-seed admin user on first start | Eliminates the chicken-and-egg problem: app starts but no one can log in. Zero-config self-hosting requires the first user to already exist. | MEDIUM | `prisma/seed.ts` uses upsert on `email` — idempotent, safe on every restart. Reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from env. Must use `auth.api.createUser()` (not raw `prisma.user.create`) to ensure Better Auth-compatible password hashing. Then sets `mustChangePassword: true` on the created user, matching the existing admin panel flow. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars | Seed reads credentials from env so deployer sets them in `.env` — no code changes required. Credentials stay on host, never in image. | LOW | Document in `.env.example` with clear placeholders. Seed uses upsert so re-running with same email is safe. Password must be changed on first login (`mustChangePassword` flag already exists in Better Auth setup). |
| Graceful entrypoint shell script | Separates concerns: migrate, then seed, then start. More debuggable than a one-liner CMD. Proper signal handling via `exec`. | LOW | `docker-entrypoint.sh`: `set -e` (exit on error), run `prisma migrate deploy`, run `prisma db seed`, `exec node server.js`. The `exec` replaces the shell so SIGTERM reaches Node correctly for graceful shutdown. |
| HEALTHCHECK in Dockerfile | Lets Docker know when app is actually ready to serve traffic, not just started. Enables `depends_on: condition: service_healthy` if future services are added. | LOW | `HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 CMD wget --no-verbose --tries=1 --spider http://localhost:3000/ || exit 1`. Use `wget` not `curl` — alpine-based images don't include curl by default. |
| `prisma db seed` configured in package.json | Standard Prisma convention — `npx prisma db seed` just works without custom script wrappers. | LOW | Add to `package.json`: `"prisma": { "seed": "tsx prisma/seed.ts" }`. Add `tsx` as dev dependency if not already present (required for running TypeScript seed scripts). |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| `prisma migrate dev` in entrypoint | Developers assume dev commands work in production | `migrate dev` is interactive, creates new migrations, watches for schema changes. It errors or creates ghost migrations in a container. | Use `prisma migrate deploy` — applies only existing migration files, no prompts, idempotent, designed for production. |
| Bake `NEXT_PUBLIC_APP_URL` into image at build time | Seems convenient | `NEXT_PUBLIC_*` vars are inlined into JS bundles at build time. A baked URL makes the image non-portable — you cannot change the hostname without rebuilding. This breaks environments where the image is built on one machine and deployed on another with a different URL. | Document clearly in README: "Set `NEXT_PUBLIC_APP_URL` and `BETTER_AUTH_URL` before running `docker compose build`." This is a known Next.js + Docker constraint. |
| Postgres/MySQL sidecar in docker-compose | "Real databases are better" | Contradicts the existing architecture decision (SQLite chosen deliberately for simplicity at small scale). Adds a second container, separate volume, networking, backup complexity. At 5-10 users, SQLite is faster and simpler. | SQLite on a host-mounted volume. If scale changes, that's a separate migration decision for a future milestone. |
| Multiple volumes (app data vs cache vs logs) | "Better organization" | SQLite is a single file. Over-engineering volume structure adds compose complexity for no benefit. | Single `/app/data/` volume. One directory, one file, one mount. |
| Watchtower / auto-update | "Stay up to date automatically" | Auto-pull-and-restart without manual review can break the app mid-day. Unreviewed migrations run automatically. | Document a manual update procedure: `docker compose pull && docker compose up -d`. User controls timing. |
| `.env` file baked into Docker image | "Simplifies deployment" | Secrets in image layers are visible via `docker history`. `BETTER_AUTH_SECRET` and `ADMIN_PASSWORD` in a Docker image is a security failure. | `env_file: .env` in `docker-compose.yml` — file stays on host, never enters image layers. |
| Forced password change dialog removed for seed admin | "Why make admin change password?" | The `mustChangePassword` flow is already built and tested. Removing it for the seed user creates inconsistency and removes a useful security prompt (default password should always be changed). | Keep `mustChangePassword: true` on the seeded admin. The flow already exists and works. |

---

## Feature Dependencies

```
[Volume-mounted SQLite]
    └──required by──> [Auto-migrate on startup]
                          └──required by──> [Auto-seed admin user]
                                                └──requires──> [ADMIN_EMAIL / ADMIN_PASSWORD env vars]
                                                └──requires──> [auth.api.createUser (already in codebase)]
                                                └──requires──> [prisma db seed config in package.json]

[output: "standalone" in next.config.ts]
    └──required by──> [Multi-stage Dockerfile]

[Multi-stage Dockerfile]
    └──required by──> [Non-root container user]
    └──required by──> [HEALTHCHECK]
    └──required by──> [Prisma files in runner stage]
    └──required by──> [docker-entrypoint.sh copied into image]

[docker-entrypoint.sh]
    └──orchestrates──> [Auto-migrate on startup]
    └──orchestrates──> [Auto-seed admin user]
    └──then starts──> [node server.js]

[docker-compose.yml]
    └──references──> [Dockerfile]
    └──mounts──> [Volume-mounted SQLite]
    └──loads──> [.env file (host)]

[.env.example]
    └──documents──> [ADMIN_EMAIL / ADMIN_PASSWORD]
    └──documents──> [DATABASE_URL with /app/data/ path]
    └──documents──> [BETTER_AUTH_URL with server hostname warning]
```

### Dependency Notes

- **No seed script exists yet.** `prisma/seed.ts` must be created. `package.json` must be updated with `prisma.seed` config. `tsx` must be available as a dev dependency.
- **Entrypoint must run migrate before seed.** Seed inserts into tables that schema migrations create. If migration has not run, seed fails with "table does not exist."
- **Seed must use `auth.api.createUser()` not raw Prisma.** Better Auth stores passwords as hashed values in a specific format. Creating a user directly via `prisma.user.create()` with a plain password string will create an account that cannot log in. The exact same API call used in `src/lib/actions/admin.ts` must be used in the seed.
- **`output: "standalone"` must be set before Dockerfile is written.** The Dockerfile's runner stage is structured around `.next/standalone` output. Without this config, the standalone folder does not exist and the runner stage fails.
- **`BETTER_AUTH_URL` in `auth.ts` hardcodes localhost.** This must be changed to read from `process.env.BETTER_AUTH_URL` to work correctly when deployed at a non-localhost hostname.

---

## MVP Definition

### Launch With (v2.3)

Minimum viable Docker deployment — git clone to running in under 5 minutes.

- [ ] Add `output: "standalone"` to `next.config.ts`
- [ ] Create multi-stage `Dockerfile` (deps → builder → runner, non-root user)
- [ ] Create `docker-compose.yml` with volume, env_file, port mapping
- [ ] Create `docker-entrypoint.sh` (migrate → seed → exec node)
- [ ] Create `prisma/seed.ts` — upserts admin user from `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars
- [ ] Add `prisma.seed` config to `package.json`
- [ ] Add `HEALTHCHECK` to Dockerfile
- [ ] Update `.env.example` with Docker-specific vars and notes
- [ ] Update README with deployment section

### Add After Validation (v2.x)

- [ ] Litestream sidecar for SQLite backup-to-S3/B2 — add when users report fear of data loss; adds compose service and binary
- [ ] Caddy/nginx in compose for TLS termination — add when users want HTTPS without a separate reverse proxy on the host

### Future Consideration (v3+)

- [ ] Multi-arch image build (amd64 + arm64) — relevant for ARM VPS or Raspberry Pi deployment; requires CI/CD matrix build
- [ ] GitHub Actions workflow for automated image builds — when the user base grows and manual build is friction

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| `output: "standalone"` in next.config.ts | HIGH | LOW | P1 |
| Multi-stage Dockerfile | HIGH | MEDIUM | P1 |
| docker-compose.yml | HIGH | LOW | P1 |
| Volume-mounted SQLite | HIGH | LOW | P1 |
| Auto-migrate on startup | HIGH | LOW | P1 |
| Auto-seed admin user (seed.ts) | HIGH | MEDIUM | P1 |
| Graceful entrypoint script | HIGH | LOW | P1 |
| HEALTHCHECK | MEDIUM | LOW | P1 |
| .env.example update | HIGH | LOW | P1 |
| README deployment section | HIGH | LOW | P1 |
| Litestream backup | MEDIUM | HIGH | P3 |
| Reverse proxy in compose | LOW | MEDIUM | P3 |

**Priority key:**
- P1: Must have for v2.3 launch
- P3: Nice to have, future milestone

---

## Seed Script: Key Implementation Detail

The admin seed script does not exist yet. The pattern to follow is already in the codebase at `src/lib/actions/admin.ts`:

```typescript
// Pattern from adminCreateUser — seed must replicate this
const result = await auth.api.createUser({
  body: {
    email: process.env.ADMIN_EMAIL!,
    name: "Admin",
    password: process.env.ADMIN_PASSWORD!,
    role: "admin",
  },
});
// Then set mustChangePassword: true on the created user
```

The seed must be idempotent. Use a `try/catch` around the `createUser` call, or query first:

```typescript
// Idempotent pattern: skip if admin already exists
const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
if (!existing) {
  // create via auth.api.createUser
}
```

This avoids errors on every container restart after the first run.

---

## Sources

- [Next.js Official Docs: Deploying (standalone)](https://nextjs.org/docs/app/getting-started/deploying) — HIGH confidence
- [Prisma Docker Guide](https://www.prisma.io/docs/guides/docker) — HIGH confidence
- [Prisma Seeding Docs](https://www.prisma.io/docs/orm/prisma-migrate/workflows/seeding) — HIGH confidence
- [Prisma Production Seeding Discussion](https://github.com/prisma/prisma/discussions/15890) — MEDIUM confidence
- [Docker Health Check Guide (Dash0)](https://www.dash0.com/guides/docker-health-check-a-practical-guide) — HIGH confidence
- [Next.js Docker Discussion (GitHub)](https://github.com/vercel/next.js/discussions/16995) — MEDIUM confidence
- [Dockerizing Next.js in 2025 (Medium)](https://medium.com/front-end-world/dockerizing-a-next-js-application-in-2025-bacdca4810fe) — MEDIUM confidence
- Codebase inspection (ground truth, HIGH confidence):
  - `next.config.ts` — no standalone output yet
  - `src/lib/auth.ts` — Better Auth configuration, `trustedOrigins` hardcoded
  - `src/lib/actions/admin.ts` — createUser pattern seed must replicate
  - `.env.example` — current env var set

---

*Feature research for: v2.3 Deployment & Containerization — self-hosted stock portfolio app*
*Researched: 2026-03-12*
