# Architecture Research

**Domain:** Docker containerization of Next.js 16 + Prisma 7 + SQLite (v2.3)
**Researched:** 2026-03-12
**Confidence:** HIGH (official Next.js docs, official Prisma docs, verified community patterns)

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Docker Build (multi-stage)                    │
├──────────────────┬──────────────────┬───────────────────────────┤
│  Stage 1: deps   │  Stage 2: builder│  Stage 3: runner          │
│                  │                  │                            │
│  node:20-slim    │  node:20-slim    │  node:20-slim (minimal)    │
│  npm ci          │  prisma generate │  .next/standalone/         │
│  (cached layer)  │  next build      │  .next/static/             │
│                  │  → .next/        │  public/                   │
│                  │    standalone/   │  prisma/ (migrations)      │
│                  │                  │  scripts/ (seed-admin)     │
│                  │                  │  node_modules/prisma/      │
│                  │                  │  node_modules/@prisma/     │
│                  │                  │  node_modules/dotenv/      │
│                  │                  │  node_modules/tsx/         │
│                  │                  │  entrypoint.sh             │
└──────────────────┴──────────────────┴───────────────────────────┘
                                               │
                                        docker compose up
                                               │
                              ┌────────────────▼────────────────┐
                              │         Container Runtime        │
                              │                                  │
                              │  entrypoint.sh                   │
                              │    1. prisma migrate deploy      │
                              │    2. tsx seed-admin.ts          │
                              │       (exits early if admin      │
                              │        already exists)           │
                              │    3. exec node server.js        │
                              │                                  │
                              │  PORT 3000                       │
                              └──────────────┬───────────────────┘
                                             │
                              ┌──────────────▼───────────────────┐
                              │         Host Bind-Mount           │
                              │  host: ./data/                   │
                              │  container: /data/               │
                              │  DATABASE_URL=file:/data/app.db  │
                              └──────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| `Dockerfile` | Multi-stage production image | 3 stages: deps / builder / runner |
| `docker-compose.yml` | One-liner deployment, volume wiring, env passthrough | Bind-mount `./data:/data`, port 3000 |
| `entrypoint.sh` | Migration + idempotent seed + app start | POSIX shell script; `exec node server.js` at end |
| `next.config.ts` | Enable standalone output | Add `output: "standalone"` |
| `.dockerignore` | Exclude dev artifacts from build context | node_modules, .next, dev.db, .env |
| `./data/` (host dir) | Persistent SQLite storage | Created on host before first run; bind-mounted into container |

## Recommended Project Structure

```
/ (project root)
├── Dockerfile                    # NEW: multi-stage production build
├── docker-compose.yml            # NEW: one-liner deployment
├── entrypoint.sh                 # NEW: migrate + seed + start
├── .dockerignore                 # NEW: exclude build cruft
├── next.config.ts                # MODIFY: add output: "standalone"
├── package.json                  # MODIFY: add "prebuild": "prisma generate"
├── .gitignore                    # MODIFY: add data/ entry
├── .env.example                  # MODIFY: update DATABASE_URL example
├── prisma/
│   ├── schema.prisma             # unchanged — custom output already set
│   └── migrations/               # copied into image for migrate deploy
├── scripts/
│   └── seed-admin.ts             # unchanged — already idempotent
├── src/
│   └── generated/prisma/         # generated during Docker build stage
└── data/                         # NEW: host directory, git-ignored
    └── app.db                    # SQLite file, persisted via volume mount
```

### Structure Rationale

- **`./data/` host directory:** Separates ephemeral container from persistent data. Rebuilt containers do not touch the database. Backups are a simple file copy.
- **`entrypoint.sh` at project root:** Single entry-point responsibility; keeps Dockerfile CMD clean. Must be `chmod +x` before build.
- **`prisma/migrations/` in image:** `prisma migrate deploy` needs migration files at runtime. They are NOT part of `.next/standalone/` and must be explicitly copied into the runner stage.
- **Selective node_modules copies in runner stage:** `prisma` CLI is a devDependency — it won't be in the auto-traced standalone node_modules. Required explicitly for `migrate deploy` at container start.

## Architectural Patterns

### Pattern 1: Next.js Standalone Output Mode

**What:** `output: "standalone"` in `next.config.ts` makes `next build` produce `.next/standalone/` — a self-contained Node.js server with only the node_modules that are actually imported via output file tracing. Final image size drops from ~1 GB to ~150-200 MB.

**When to use:** All production Docker deployments of Next.js apps. Required for this milestone.

**Trade-offs:** Build is slightly slower (file tracing pass). Native binary packages like `better-sqlite3` may need explicit inclusion if tracing misses them — but Next.js has `better-sqlite3` and `@prisma/client` on its auto-externalPackages list, so they will be included in the standalone node_modules automatically (HIGH confidence — verified in Next.js docs).

**Required change to `next.config.ts`:**

```typescript
const nextConfig: NextConfig = {
  output: "standalone",   // ADD THIS LINE
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async redirects() {
    return [
      { source: "/dcf", destination: "/stocks", permanent: true },
      { source: "/dcf/:ticker", destination: "/stocks/:ticker", permanent: true },
    ];
  },
};
```

**Verification:** After adding `output: "standalone"`, run `npm run build` locally and confirm `.next/standalone/` directory is created with `server.js` at its root.

---

### Pattern 2: Prisma Generate in Builder Stage

**What:** Run `prisma generate` during the Docker build (builder stage), before `next build`. The generated client lands in `src/generated/prisma/` and gets traced into `.next/standalone/` as part of the build output.

**When to use:** Every Next.js + Prisma Docker build.

**Trade-offs:** `prisma` CLI is in this project's devDependencies. It's available during the builder stage (full deps install). The runner stage does not need the CLI for Prisma client usage — only for `migrate deploy`.

**Required change to `package.json`:**

```json
"scripts": {
  "prebuild": "prisma generate",
  "build": "next build",
  ...
}
```

The `prebuild` script fires automatically before `npm run build`, ensuring the generated client exists before Next.js traces imports.

**Note on custom output path:** This project already has `output = "../src/generated/prisma"` in `schema.prisma`. The generated client is imported from `@/generated/prisma/client` throughout the app. This is the correct approach — it avoids package manager resolution issues inside containers (confirmed in Prisma docs).

---

### Pattern 3: Selective node_modules Copy for Prisma CLI in Runner Stage

**What:** The Next.js standalone output only traces runtime imports. The `prisma` CLI (a devDependency) and its dependencies are not included. Since `entrypoint.sh` runs `prisma migrate deploy` at container start, the CLI must be present in the runner stage.

**Solution:** Explicitly copy the required packages from the builder stage into the runner stage:

```dockerfile
# In runner stage, after COPY .next/standalone ./
COPY --from=builder --chown=node:node /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=node:node /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder --chown=node:node /app/node_modules/dotenv ./node_modules/dotenv
COPY --from=builder --chown=node:node /app/node_modules/tsx ./node_modules/tsx
COPY --from=builder --chown=node:node /app/node_modules/.bin/tsx ./node_modules/.bin/tsx
```

The standalone output already includes `@prisma/client` and `@prisma/adapter-better-sqlite3` via tracing. The explicit copies above are for the CLI tools only.

**Why `tsx`:** The `seed-admin.ts` script is TypeScript and is executed via `npx tsx`. `tsx` must be available in the runner stage.

---

### Pattern 4: Idempotent Entrypoint Script

**What:** A shell script (`entrypoint.sh`) runs on every container start:
1. `prisma migrate deploy` — idempotent; only applies pending migrations, safe to repeat every start.
2. `npx tsx /app/scripts/seed-admin.ts` — naturally idempotent; the script itself queries for an existing admin and returns early if found.
3. `exec node server.js` — replaces shell with Node process (PID 1), enabling proper SIGTERM handling.

**When to use:** Any container needing schema management and initial data seeding.

**Why `seed-admin.ts` is unconditionally called:** The script already checks `prisma.user.findFirst({ where: { role: "admin" } })` and exits without changes if an admin exists. This one extra DB query per container start (~50ms) is acceptable for a small self-hosted app and is simpler than managing a sentinel file.

**`entrypoint.sh`:**

```sh
#!/bin/sh
set -e

echo "[entrypoint] Running database migrations..."
npx prisma migrate deploy

echo "[entrypoint] Running admin seed (idempotent)..."
npx tsx /app/scripts/seed-admin.ts

echo "[entrypoint] Starting Next.js server..."
exec node server.js
```

**`exec` is mandatory:** Without `exec`, Node.js is a child of the shell. Docker sends SIGTERM to PID 1 (the shell), which may not forward it, causing unclean shutdown.

---

### Pattern 5: SQLite Bind-Mount Volume

**What:** Mount a host directory (`./data/`) to `/data/` in the container. Set `DATABASE_URL=file:/data/app.db`. The SQLite file lives on the host and survives container rebuilds, upgrades, and `docker compose down`.

**When to use:** All single-instance SQLite deployments in Docker.

**Why bind-mount, not named volume:** A bind-mount maps directly to a host filesystem path (`./data/`), making backups trivial (`cp ./data/app.db ./backup/`) and the file directly inspectable. Named volumes are stored in Docker's managed area (`/var/lib/docker/volumes/`) which requires `docker cp` to access.

**`docker-compose.yml`:**

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: "file:/data/app.db"
      BETTER_AUTH_SECRET: "${BETTER_AUTH_SECRET}"
      BETTER_AUTH_URL: "${BETTER_AUTH_URL}"
      NEXT_PUBLIC_APP_URL: "${NEXT_PUBLIC_APP_URL}"
      NODE_ENV: "production"
    volumes:
      - ./data:/data
    restart: unless-stopped
```

**`.env` file on host (not committed):** `docker-compose.yml` interpolates `${BETTER_AUTH_SECRET}` etc. from a `.env` file in the same directory. The operator creates this file on the server before first run. `DATABASE_URL` is set directly in compose (not interpolated) so it's always correct regardless of host `.env`.

**Host setup steps before first run:**
```sh
mkdir -p data
cp .env.example .env
# Edit .env with real values
docker compose up -d
```

## Data Flow

### Container Startup Flow

```
docker compose up
    │
    ▼
entrypoint.sh starts
    │
    ├─► prisma migrate deploy
    │       reads: /app/prisma/migrations/
    │       writes: /data/app.db (creates if absent; applies pending migrations)
    │       idempotent: no-op if all migrations already applied
    │
    ├─► npx tsx /app/scripts/seed-admin.ts
    │       reads DATABASE_URL → /data/app.db
    │       queries: user table for existing admin
    │       if none found: creates admin@depot.local / admin1234
    │       if found: prints message and exits (no writes)
    │
    └─► exec node server.js
            reads: DATABASE_URL → /data/app.db
            listens: 0.0.0.0:3000
            serves: Next.js app router + API routes
```

### Docker Build Flow

```
docker build (or docker compose build)
    │
    ├─► Stage 1: deps
    │       COPY package.json package-lock.json
    │       RUN npm ci
    │       → layer cached until lockfile changes
    │
    ├─► Stage 2: builder
    │       COPY --from=deps node_modules ./node_modules
    │       COPY prisma/ src/ public/ next.config.ts tsconfig.json prisma.config.ts
    │       RUN npm run build
    │           → fires prebuild: prisma generate (→ src/generated/prisma/)
    │           → fires next build (→ .next/standalone/)
    │
    └─► Stage 3: runner
            COPY --from=builder .next/standalone ./
            COPY --from=builder .next/static ./.next/static
            COPY --from=builder public ./public
            COPY --from=builder prisma ./prisma          (migrations)
            COPY --from=builder scripts ./scripts        (seed-admin.ts)
            COPY --from=builder prisma CLI packages      (for migrate deploy)
            COPY entrypoint.sh /usr/local/bin/entrypoint.sh
            USER node
            ENTRYPOINT ["entrypoint.sh"]
```

### Request Flow (unchanged from existing app)

```
Browser Request (port 3000)
    ↓
Next.js server.js (standalone)
    ↓
App Router: Server Component / API Route
    ↓
src/lib/prisma.ts
  PrismaBetterSqlite3 adapter
  DATABASE_URL env → /data/app.db
    ↓
better-sqlite3 (native addon, auto-traced into standalone)
    ↓
SQLite file at /data/app.db (bind-mounted from ./data/app.db on host)
```

## New vs Modified Components

### New Files

| File | Purpose |
|------|---------|
| `Dockerfile` | Multi-stage build (deps / builder / runner) |
| `docker-compose.yml` | Service definition, volume, env vars, port |
| `entrypoint.sh` | `prisma migrate deploy` + seed + `exec node server.js` |
| `.dockerignore` | Exclude node_modules, .next, dev.db, .env, data/ |
| `data/` (directory) | Host-side SQLite persistence; bind-mounted to `/data/` |

### Modified Files

| File | Change | Reason |
|------|--------|--------|
| `next.config.ts` | Add `output: "standalone"` | Required for minimal Docker image |
| `package.json` | Add `"prebuild": "prisma generate"` script | Ensures client exists before `next build` |
| `.gitignore` | Add `data/` and `data/*.db` | Prevent committing database file |
| `.env.example` | Update `DATABASE_URL` example to `file:/data/app.db` | Document production path |

### Unchanged Files

| File | Reason |
|------|--------|
| `prisma/schema.prisma` | Custom output path already correctly set to `../src/generated/prisma` |
| `src/lib/prisma.ts` | Already reads `DATABASE_URL` from env with fallback |
| `scripts/seed-admin.ts` | Already idempotent; reads `DATABASE_URL` from env |
| `prisma.config.ts` | Already reads `DATABASE_URL` from env |
| All application code | No changes needed — containerization is infrastructure only |

## Build Order Considerations

**Dependency chain (must be sequential):**

1. `npm ci` completes → devDependencies including `prisma` CLI available
2. `prisma generate` completes → `src/generated/prisma/` exists
3. `next build` completes → `.next/standalone/` exists with traced deps
4. Runner stage assembles → image ready
5. Container starts → `prisma migrate deploy` completes (schema correct)
6. `seed-admin.ts` runs → admin account created if missing
7. `node server.js` starts → app accepting requests

**Build cache optimization:** Stage 1 (deps) is cached after first build. Subsequent builds skip `npm ci` unless `package-lock.json` changes. Source code changes only trigger Stage 2 and Stage 3.

**Critical:** Copy `package.json` and `package-lock.json` into Stage 1 BEFORE copying source code. This keeps the npm install layer cached on source-only changes.

## Anti-Patterns

### Anti-Pattern 1: Using `prisma migrate dev` in production

**What people do:** Put `prisma migrate dev` in the entrypoint script.

**Why it's wrong:** `migrate dev` is interactive, creates new migration files, and resets the database in some scenarios. It is explicitly not intended for production use.

**Do this instead:** Always use `prisma migrate deploy` in production containers. It is safe, idempotent, and only applies pending migrations.

---

### Anti-Pattern 2: SQLite file inside the container (no volume)

**What people do:** Set `DATABASE_URL=file:/app/dev.db` and don't mount a volume.

**Why it's wrong:** The writable layer of a container is discarded when the container is removed or recreated. `docker compose down && docker compose up` loses all data.

**Do this instead:** Bind-mount `./data:/data` and set `DATABASE_URL=file:/data/app.db`. The SQLite file on the host survives container lifecycle events.

---

### Anti-Pattern 3: Copying entire `node_modules` into runner stage

**What people do:** `COPY --from=builder /app/node_modules ./node_modules` in the runner stage.

**Why it's wrong:** Copies hundreds of devDependency packages (TypeScript, ESLint, etc.) into the production image. Adds 500MB+ and negates standalone output benefits.

**Do this instead:** The standalone output already contains only runtime node_modules via tracing. Explicitly copy only the small set of packages needed for entrypoint tooling: `prisma`, `@prisma/*`, `dotenv`, `tsx`.

---

### Anti-Pattern 4: Hardcoding `DATABASE_URL` as a Dockerfile `ENV`

**What people do:** `ENV DATABASE_URL="file:/data/app.db"` baked into the Dockerfile.

**Why it's wrong:** The value is embedded in the image and cannot be overridden without rebuilding. Makes the image less portable if the DB path ever needs to change.

**Do this instead:** Set `DATABASE_URL` in `docker-compose.yml` under `environment:`. The image has no `DATABASE_URL` baked in.

---

### Anti-Pattern 5: Building with `DATABASE_URL` pointing to a non-existent file

**What people do:** Run `docker build` without setting `DATABASE_URL`, expecting it to work.

**Why this can cause issues:** If any Next.js page is accidentally rendered as static at build time and it attempts a DB query, the build will fail. In Next.js 15/16, app router pages using `cookies()`, `headers()`, or dynamic data are automatically `force-dynamic`. Since Better Auth uses cookies/headers for session checks on every protected page, all app pages will be dynamic by default.

**Do this instead:** No action needed for this codebase — the auth pattern ensures all app pages are dynamic. But set `NEXT_TELEMETRY_DISABLED=1` and `NODE_ENV=production` in the builder stage to avoid noise. If a build fails with a DB error, add `export const dynamic = "force-dynamic"` to the offending route.

---

### Anti-Pattern 6: Running `seed-admin.ts` with a sentinel file instead of DB check

**What people do:** Create `/data/.seeded` after first seed run; check for file existence on every start.

**Why it's wrong:** The sentinel file adds filesystem coupling and can get out of sync (e.g., if the DB is replaced manually). It's also unnecessary given `seed-admin.ts` already queries the DB.

**Do this instead:** Call `seed-admin.ts` unconditionally. It queries `prisma.user.findFirst({ where: { role: "admin" } })` and exits early if an admin exists. One extra DB query per container start is negligible.

## Integration Points

### External Services

| Service | Integration Pattern | Docker Notes |
|---------|---------------------|--------------|
| Yahoo Finance | HTTP fetch from server components | No change; container egress works |
| Finnhub API | HTTP fetch via FINNHUB_API_KEY env var | Pass via `docker-compose.yml` environment |

### Internal Boundaries

| Boundary | Communication | Docker Notes |
|----------|---------------|--------------|
| Next.js app ↔ SQLite | `src/lib/prisma.ts` via `DATABASE_URL` | Must point to `/data/app.db` (volume-mounted) |
| `entrypoint.sh` ↔ migrations | `prisma migrate deploy` reads `prisma/migrations/` | Both migration files and Prisma CLI must be in runner image |
| `entrypoint.sh` ↔ seed | `npx tsx scripts/seed-admin.ts` | `tsx` and scripts dir must be in runner image |
| Better Auth ↔ SQLite | Same Prisma client, same `DATABASE_URL` | No change from app perspective |
| Host ↔ container | Bind-mount `./data:/data` | Host's `./data/app.db` is the canonical database |

### Environment Variables Required at Runtime

| Variable | Value in Docker | Source |
|----------|-----------------|--------|
| `DATABASE_URL` | `file:/data/app.db` | `docker-compose.yml` environment (hardcoded) |
| `BETTER_AUTH_SECRET` | 32-char random string | Host `.env` file, interpolated by compose |
| `BETTER_AUTH_URL` | `http://your-server:3000` | Host `.env` file |
| `NEXT_PUBLIC_APP_URL` | `http://your-server:3000` | Host `.env` file |
| `FINNHUB_API_KEY` | API key | Host `.env` file (optional) |
| `NODE_ENV` | `production` | `docker-compose.yml` environment (hardcoded) |

## Scaling Considerations

This app targets a small private server with a small trusted user group. Docker adds operational portability, not horizontal scaling.

| Scale | Architecture |
|-------|--------------|
| 1-10 users | Single container, SQLite bind-mount — this design is correct |
| 10-50 users | SQLite WAL mode improves concurrent read performance. Enable with `PRAGMA journal_mode=WAL` via a migration. |
| 50+ users | SQLite single-writer limit becomes real. Migrate to PostgreSQL: update `schema.prisma` datasource, replace `@prisma/adapter-better-sqlite3` with `@prisma/adapter-pg`, update compose to add postgres service. |

### Scaling Priorities

1. **First bottleneck:** SQLite write lock under concurrent transactions. WAL mode is a one-migration fix.
2. **Second bottleneck:** Yahoo Finance rate limiting (existing issue, existing cache). No Docker-specific action needed.

## Sources

- [Next.js Deploying — Official Docs](https://nextjs.org/docs/app/getting-started/deploying) — current as of 2026-02-27 (HIGH confidence)
- [Next.js with-docker example — Official reference](https://github.com/vercel/next.js/tree/canary/examples/with-docker) (HIGH confidence)
- [Prisma with Docker — Official Guide](https://www.prisma.io/docs/guides/docker) (HIGH confidence)
- [serverExternalPackages — Next.js docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages) — confirms `better-sqlite3` and `@prisma/client` are auto-opted-out (HIGH confidence)
- [Next.js + Prisma in Docker — blog.jonrshar.pe, Dec 2024](https://blog.jonrshar.pe/2024/Dec/24/nextjs-prisma-docker.html) — entrypoint pattern (MEDIUM confidence)
- [Prisma Discussion #28759 — prisma.config.ts missing modules in runner stage](https://github.com/prisma/prisma/discussions/28759) — selective copy solution (MEDIUM confidence)
- [Prisma Discussion #25754 — initialize Prisma after standalone build](https://github.com/prisma/prisma/discussions/25754) (MEDIUM confidence)
- Direct codebase inspection: `prisma/schema.prisma`, `src/lib/prisma.ts`, `scripts/seed-admin.ts`, `prisma.config.ts`, `package.json`

---

*Architecture research for: Docker containerization — Next.js 16 + Prisma 7 + SQLite (v2.3)*
*Researched: 2026-03-12*
