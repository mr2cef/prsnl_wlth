# Stack Research

**Domain:** Docker containerization of Next.js 16 + Prisma + SQLite (existing app)
**Researched:** 2026-03-12
**Confidence:** HIGH

> **Context:** This is a SUBSEQUENT MILESTONE research file for v2.3 Deploy & Containerize. The existing stack (Next.js 16.1.6, React 19.2.3, Prisma 7.4.1 with `@prisma/adapter-better-sqlite3`, Better Auth 1.4.18, shadcn/ui, yahoo-finance2 v3.13.0, etc.) is already installed and validated. This file covers ONLY what is new or changes for Docker containerization, one-liner deployment, data persistence, and auto-seeded admin.

---

## What Does NOT Need to Change

No new npm packages are required. All capabilities exist:

| v2.3 Feature | How Existing Stack Handles It |
|---|---|
| Run migrations on container start | `prisma migrate deploy` — Prisma CLI already installed as dev dep |
| Auto-seed admin user | `scripts/seed-admin.ts` already exists and is already idempotent |
| SQLite data persistence | Volume-mounted path + `DATABASE_URL` env var pointing to volume |
| Build the Next.js app | `npm run build` — already in package.json |
| Run TypeScript seed script | `tsx scripts/seed-admin.ts` — tsx already installed as dev dep |

---

## Recommended Stack Additions

### Core Technologies (Docker-specific — no npm installs)

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| `node:24-slim` (Debian) | 24.x LTS | Docker base image for all stages | Current LTS; Debian slim avoids Alpine's musl/glibc incompatibility with `better-sqlite3` native addon; used in the official Next.js Docker example |
| Next.js `output: "standalone"` | (already at 16.1.6) | Produces self-contained `.next/standalone` | Drops image size from ~1 GB to ~100-200 MB; bundles only actually-imported node_modules; officially recommended by Vercel |
| Multi-stage Dockerfile | — | `deps` / `builder` / `runner` three-stage pattern | Clean layer caching: deps installs packages, builder compiles, runner copies only the minimal standalone artifact |
| Docker Compose v2 | Bundled with Docker Engine 24+ | One-liner deployment via `docker compose up` | Single-file orchestration; env var injection; volume declaration; no extra tooling |
| Shell entrypoint script (`entrypoint.sh`) | — | Runs `prisma migrate deploy` + seed + `node server.js` on start | Idempotent init; more readable and extensible than inline `CMD ["sh", "-c", "..."]` |

### No New npm Packages Required

```bash
# Zero new installs for this milestone
```

---

## Critical Technical Decision: Base Image

**Use `node:24-slim` (Debian). Do NOT use Alpine.**

The project uses `better-sqlite3` (`^12.6.2`), a native Node.js addon compiled against `glibc`. Alpine Linux uses `musl libc`. These are binary-incompatible.

**Failure mode:** `Error loading shared library better-sqlite3.node: Exec format error` — the container starts, imports Prisma, Prisma loads the adapter, the adapter loads `better-sqlite3.node`, and the process crashes.

The `better-sqlite3` maintainer explicitly states:
> "I'd try to get running with a Debian slim image instead (the image will be slightly larger, but everything should 'just work' out of the box)."

Use `node:24-slim` for all three stages. Alpine is a non-starter for this project.

---

## Next.js Standalone Output

Add one line to `next.config.ts`:

```typescript
const nextConfig: NextConfig = {
  output: "standalone",
  // ... existing redirects and allowedDevOrigins
};
```

What `output: "standalone"` produces in `.next/standalone/`:
- `server.js` — the standalone Node.js server entry point
- `node_modules/` — only packages actually imported at runtime (tree-shaken)
- Does NOT include `.next/static/` or `public/` — these must be copied separately in the runner stage

---

## Prisma in Multi-Stage Docker

Three things must exist in the runner stage for Prisma to function:

1. **Migration files** — `prisma migrate deploy` reads the SQL files in `prisma/migrations/`
2. **Prisma CLI binary** — the `prisma` executable (`node_modules/.bin/prisma`) to run `migrate deploy`
3. **`tsx` binary** — to execute `scripts/seed-admin.ts`

The generated Prisma client (`src/generated/prisma`) is bundled by the Next.js standalone build automatically — no manual copy needed.

In the builder stage, copy the prisma directory before building:
```dockerfile
COPY prisma ./prisma
```

In the runner stage, copy from builder:
```dockerfile
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/node_modules/.bin/prisma ./node_modules/.bin/prisma
COPY --from=builder /app/node_modules/.bin/tsx ./node_modules/.bin/tsx
# Prisma's CLI peer deps
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
# tsx peer deps
COPY --from=builder /app/node_modules/tsx ./node_modules/tsx
```

**Alternative approach (simpler):** Copy `node_modules` in full from the deps stage into the runner, then rely on standalone output for the app itself. This is larger but avoids any missed transitive dependency issues. Acceptable given this is a private single-server deployment with no image size budget concerns.

---

## SQLite Volume Mount

The `DATABASE_URL` must point to a path on the Docker volume:

```
DATABASE_URL=file:/data/prod.db
```

Note: Prisma with `@prisma/adapter-better-sqlite3` strips the `file:` prefix when passing to better-sqlite3. The path `/data/prod.db` must be on the volume and writable by the `node` user.

In the Dockerfile runner stage, create and own the directory:
```dockerfile
RUN mkdir -p /data && chown node:node /data
VOLUME /data
```

In `docker-compose.yml`:
```yaml
volumes:
  depot_data:/data

services:
  app:
    volumes:
      - depot_data:/data
```

The named volume `depot_data` persists across container restarts and updates (`docker compose pull && docker compose up -d`).

---

## Entrypoint Script Pattern

```sh
#!/bin/sh
set -e

echo "Running Prisma migrations..."
npx prisma migrate deploy

echo "Running admin seed (idempotent)..."
npx tsx scripts/seed-admin.ts

echo "Starting Next.js server..."
exec node server.js
```

**Why the seed is safe to run unconditionally:** `scripts/seed-admin.ts` already checks `if (existing) { return; }` before creating the admin user. Running it on every container start is harmless — it exits immediately after the first run.

**`set -e`** ensures the container exits with an error code if migrations fail (e.g., corrupt DB, schema conflict), rather than starting the app against a broken database.

---

## Required Environment Variables

Pass at runtime via `.env` next to `docker-compose.yml` (Docker Compose picks it up automatically) or via `environment:` in compose:

| Variable | Example | Required | Notes |
|----------|---------|----------|-------|
| `DATABASE_URL` | `file:/data/prod.db` | YES | Must point to volume path |
| `BETTER_AUTH_SECRET` | 32+ char random string | YES | Never hardcode; generate once |
| `BETTER_AUTH_URL` | `http://192.168.1.10:3000` | YES | Must match server URL for cookie domain |
| `NEXT_PUBLIC_APP_URL` | `http://192.168.1.10:3000` | YES | Client-side URL base |
| `FINNHUB_API_KEY` | your key | NO | Only if Finnhub features used |

Two environment variables must also be set in the Dockerfile itself (not at runtime) for the Next.js standalone server to bind correctly:

```dockerfile
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000
```

Without `HOSTNAME=0.0.0.0`, the standalone server binds to `127.0.0.1` only and is unreachable from outside the container.

---

## docker-compose.yml Structure

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=file:/data/prod.db
      - BETTER_AUTH_SECRET=${BETTER_AUTH_SECRET}
      - BETTER_AUTH_URL=${BETTER_AUTH_URL}
      - NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
    volumes:
      - depot_data:/data
    restart: unless-stopped

volumes:
  depot_data:
```

Users create a `.env` file in the same directory as `docker-compose.yml` and set their own values. The image is rebuilt with `docker compose build` when source changes; data survives in the named volume.

---

## .dockerignore

Required to avoid bloating the build context (prevents `COPY . .` from including gigabytes of node_modules):

```
node_modules
.next
.git
.env
.env.local
prisma/dev.db
prisma/*.db
.planning
*.md
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| `node:24-slim` (Debian) | `node:24-alpine` | Only if all native addons are eliminated. `better-sqlite3` makes Alpine a non-starter here. |
| `prisma migrate deploy` in entrypoint | Bake migrations into `docker build` | Never for a volume-mounted database — the DB file doesn't exist at build time, only at runtime. |
| Standalone output | Standard `npm run start` (non-standalone) | Standalone is strictly better for Docker: smaller image, no extra node_modules. No reason to avoid it. |
| Shell entrypoint script | Inline `CMD ["sh", "-c", "..."]` | Entrypoint script is more readable, testable, and easier to extend with future init steps. |
| Named Docker volume for SQLite | Bind mount (`./data:/data`) | Bind mounts are valid for local dev. Named volumes are better for production: managed by Docker, not dependent on host path. |
| Single-container compose | Multi-container with nginx sidecar | Add nginx if TLS termination is needed. Out of scope for v2.3 — the user group is small and on a private network. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `node:24-alpine` | `better-sqlite3` native addon is glibc-compiled; Alpine uses musl; causes crash at container start | `node:24-slim` (Debian) |
| `prisma migrate dev` in entrypoint | Dev-only command; creates shadow databases, generates client, may alter migration history | `prisma migrate deploy` |
| `prisma generate` in runner stage | Generated client is already bundled by the standalone build | None — copy client from builder |
| Baking `.env` with secrets into image | `docker history` exposes baked-in env vars to anyone with image access | Runtime env vars via `docker-compose.yml` |
| `npm install` in runner stage | Installs dev dependencies, non-deterministic, slow, large image | `npm ci --omit=dev` in deps stage, copy to runner |
| `COPY . .` before `npm ci` | Invalidates npm layer cache on every source file change | Copy `package.json` + `package-lock.json` first, run `npm ci`, then `COPY . .` |
| `output: "export"` (static export) | Static export cannot run Server Actions or API routes — the entire app is built on them | `output: "standalone"` |

---

## Version Compatibility

| Package | Version in Use | Docker Compatibility Note |
|---------|---------------|--------------------------|
| `next` | 16.1.6 | Requires Node.js 18.18+; `node:24-slim` is Node.js 24 LTS — compatible |
| `better-sqlite3` | ^12.6.2 | Native addon — requires Debian base (`node:24-slim`), not Alpine |
| `@prisma/adapter-better-sqlite3` | ^7.4.1 | Stable; no special Docker config beyond base image |
| `prisma` (CLI) | ^7.4.1 | `prisma migrate deploy` is production-safe; note v7 removed automatic seeding — seed must be called explicitly in entrypoint |
| `tsx` | ^4.21.0 | Used to run `scripts/seed-admin.ts` in entrypoint; must be available in runner stage |

---

## Sources

- [Next.js Deploying docs](https://nextjs.org/docs/app/getting-started/deploying) — Docker section, standalone output confirmed (verified 2026-02-27, official docs)
- [Next.js output config](https://nextjs.org/docs/pages/api-reference/config/next-config-js/output) — `standalone` option (HIGH confidence, official docs)
- [Next.js with-docker example](https://github.com/vercel/next.js/tree/canary/examples/with-docker) — Official 3-stage Dockerfile with `node:24-slim` (HIGH confidence, official Vercel repo)
- [Prisma Docker guide](https://www.prisma.io/docs/guides/docker) — Binary targets, migration entrypoint, `node:lts-alpine` vs slim (HIGH confidence, official docs)
- [Prisma migrate deploy docs](https://www.prisma.io/docs/orm/prisma-client/deployment/deploy-database-changes-with-prisma-migrate) — Production migration workflow (HIGH confidence, official docs)
- [Prisma v7 upgrade guide](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7) — v7 removed automatic seeding; must call explicitly (HIGH confidence, official docs)
- [better-sqlite3 Alpine discussion](https://github.com/WiseLibs/better-sqlite3/discussions/1270) — Maintainer: "Debian slim instead, everything should just work" (HIGH confidence, primary maintainer statement)
- [oneuptime.com Next.js standalone Docker guide 2026](https://oneuptime.com/blog/post/2026-02-17-how-to-build-a-docker-image-for-a-nextjs-application-with-standalone-output-and-deploy-to-cloud-run/view) — Current standalone pattern confirmed (MEDIUM confidence, verified against official docs)

---

*Stack research for: v2.3 Deployment & Containerization (Docker, SQLite persistence, auto-seed)*
*Researched: 2026-03-12*
