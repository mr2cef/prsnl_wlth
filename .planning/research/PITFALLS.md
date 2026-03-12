# Pitfalls Research

**Domain:** Docker containerization of Next.js 16 + Prisma 7 + SQLite (better-sqlite3) — adding Docker to an existing production app
**Researched:** 2026-03-12
**Confidence:** HIGH — findings based on official Next.js output docs (fetched live), official Prisma Docker docs (fetched live), confirmed GitHub issues, and direct codebase analysis of this project's specific configuration

---

## Critical Pitfalls

### Pitfall 1: `public/` and `.next/static/` Are NOT Copied by Standalone Output

**What goes wrong:**
Next.js `output: 'standalone'` creates `.next/standalone/` with a minimal `server.js` but intentionally omits two directories: `public/` (images, icons, static files) and `.next/static/` (CSS bundles, JS chunks). Without explicit COPY commands in the Dockerfile, these assets are missing from the container. The app starts and serves HTML but all fonts, images, CSS, and client-side JS bundles return 404. The site looks completely broken in the browser but no startup error is thrown — server.js boots fine.

**Why it happens:**
The Next.js docs say "these should ideally be handled by a CDN instead." Developers enable standalone output expecting an all-in-one build artifact, copy only `.next/standalone/` into the runner stage, and miss that the static directories require manual inclusion. The app boots without error, so the omission is not caught until a browser test.

**How to avoid:**
In the Dockerfile runner stage, explicitly copy all three artifacts from the builder:
```dockerfile
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
```
This is the canonical pattern from the official Next.js docs and every working Next.js standalone Docker example. Verify after build: `docker run --rm <image> ls -la .next/static public` — both must be non-empty.

**Warning signs:**
- Browser shows blank page or unstyled HTML after `docker compose up`
- Network tab shows 404 for `/_next/static/chunks/*.js`
- Container logs show no startup errors despite broken frontend

**Phase to address:**
Dockerfile phase — add all three COPY commands as a checklist item, not an afterthought.

---

### Pitfall 2: Prisma Custom Output Path (`src/generated/prisma`) Breaks in Docker Standalone Build

**What goes wrong:**
This project uses `output = "../src/generated/prisma"` in `schema.prisma`, placing the generated client at `src/generated/prisma/` instead of the default `node_modules/.prisma/client/`. When Next.js builds the standalone output, `@vercel/nft` traces file imports to determine what to bundle. The custom output path is inside `src/`, which nft will trace — but the generated files must be present at build time via `prisma generate`. More critically: in the final runner stage of a multi-stage build, the standalone directory does not include the custom-path generated client unless it is explicitly copied.

Two failure modes:
1. **Build failure:** `prisma generate` is not run before `next build` → `Cannot find module 'src/generated/prisma'` during compilation
2. **Runtime failure:** The standalone output's `server.js` tries to require `src/generated/prisma` but that path does not exist in the runner stage because only `.next/standalone/` was copied

**Why it happens:**
Default Prisma output (`node_modules/.prisma/client`) is automatically included by `npm ci --omit=dev` in the runner stage. Custom output paths in `src/` are not — they require explicit handling. Most Docker + Prisma guides assume the default output path.

**How to avoid:**
Run `prisma generate` before `next build` in the Dockerfile builder stage. Because the generated files are in `src/generated/prisma`, Next.js's file tracing should include them in `.next/standalone/`. Verify by checking the standalone output: `find .next/standalone -name "client.ts" -path "*/generated/*"`. If not present, add an explicit copy:
```dockerfile
COPY --from=builder /app/src/generated ./src/generated
```
Also ensure the `prisma/` directory (containing `schema.prisma` and `migrations/`) is copied to the runner stage for migration execution.

**Warning signs:**
- `Cannot find module './generated/prisma'` or similar import error at container startup
- `prisma generate` is not in the Dockerfile RUN commands before `next build`
- The runner stage copies only `.next/standalone/` without any `src/generated/` copy

**Phase to address:**
Dockerfile phase — run `prisma generate` immediately before `next build` in the builder stage. Add a post-build verification step.

---

### Pitfall 3: `prisma migrate deploy` Runs During Docker Build (Wrong) Instead of Container Startup (Right)

**What goes wrong:**
Developers who run `RUN prisma migrate deploy` inside the Dockerfile build step encounter two failures:
1. The `DATABASE_URL` environment variable is not available at `docker build` time (only at runtime), so the command fails with "Environment variable not found: DATABASE_URL"
2. Even if the URL were available, the database file does not exist yet at build time — there is no volume mount during `docker build`

The correct pattern is to run migrations in the container entrypoint script, just before `node server.js`. But the entrypoint pattern has its own pitfall: if the entrypoint is written as a simple `sh -c "prisma migrate deploy && node server.js"` without error handling, a failed migration silently falls through and starts the app against a mismatched schema.

**Why it happens:**
Build-time migration feels natural ("ensure the DB is ready before the app starts"), but Docker build and Docker run are completely separate contexts. Build steps have no access to volumes or runtime env vars.

**How to avoid:**
Use a shell entrypoint script (`entrypoint.sh`) with explicit error checking:
```sh
#!/bin/sh
set -e
npx prisma migrate deploy
exec node server.js
```
`set -e` ensures the container exits on migration failure rather than starting with a broken schema. Make the script executable (`chmod +x entrypoint.sh`) before copying it into the image.

In `docker-compose.yml`, set `restart: on-failure` so transient startup failures (e.g., lock contention on first run) retry automatically.

**Warning signs:**
- `RUN prisma migrate deploy` appears in the Dockerfile (not in an entrypoint script)
- Entrypoint script does not use `set -e`
- App starts successfully but `SELECT COUNT(*) FROM _prisma_migrations` shows unapplied migrations

**Phase to address:**
Dockerfile phase — use an entrypoint script, never build-time migrations. Add `set -e` as a non-negotiable convention.

---

### Pitfall 4: SQLite File Permissions Fail When Volume UID Doesn't Match Container User

**What goes wrong:**
The container runs as a non-root user (correct security practice) with a specific UID (e.g., 1001). The host volume mount directory is owned by a different UID (e.g., root or the host developer's UID). SQLite requires both read and write access to the `.db` file AND the containing directory (to create the `-wal` and `-shm` journal files). The result is `SQLITE_CANTOPEN` or `EACCES: permission denied` at startup — the app cannot open the database.

This is especially common when:
- The volume is a bind mount pointing to a host directory owned by a different user
- The image has `USER node` (UID 1000) but the host directory was created as root
- The database file itself has `chmod 600` instead of `chmod 664`

**Why it happens:**
Developers test with `docker run -v ./data:/app/data` from their development machine where they own the directory. In production, the directory permissions differ. The error only appears on first run in the target environment.

**How to avoid:**
Use a named Docker volume (not a bind mount) in `docker-compose.yml`:
```yaml
volumes:
  - depot_data:/app/data
```
Named volumes are managed by Docker and automatically owned by the process that first writes to them, avoiding UID mismatch. If bind mounts are required, add a startup permission fix in the entrypoint:
```sh
chown -R node:node /app/data 2>/dev/null || true
```
Or use `user: "${UID}:${GID}"` in docker-compose.yml to run the container as the host user.

Ensure the data directory also has the SQLite WAL files writeable: SQLite creates `depot.db-wal` and `depot.db-shm` alongside the main file — the directory must be writable, not just the file.

**Warning signs:**
- `SQLITE_CANTOPEN` or `EACCES` in container logs on first startup
- The host data directory is owned by root or a different UID than the container user
- Only reproducible on the production host, not in local development

**Phase to address:**
Docker Compose phase — use named volumes as the default. Document bind mount UID requirements in deployment docs.

---

### Pitfall 5: `DATABASE_URL` Path in Container vs. Dev — `file:./dev.db` Is Wrong for Docker

**What goes wrong:**
The current `.env` has `DATABASE_URL="file:./dev.db"`. In development, this resolves relative to the working directory where Prisma runs. In Docker, the working directory is the app root (e.g., `/app`), so `file:./dev.db` would place the database at `/app/dev.db`. This is inside the container filesystem — not inside the volume mount — so the database is destroyed on every container restart or image rebuild. All user data is lost on `docker compose down`.

**Why it happens:**
The relative path works identically in dev and container environments but points to different persistence behaviors. The database is created successfully in both cases; the data loss only occurs after a container stop/restart cycle.

**How to avoid:**
Use an absolute path for the production `DATABASE_URL` that explicitly points into the mounted volume directory:
```
DATABASE_URL="file:/app/data/depot.db"
```
Mount the volume to `/app/data/` in docker-compose.yml. Never use a relative path for the database URL in a containerized deployment.

Verify: `docker compose down && docker compose up` — data must survive the restart.

**Warning signs:**
- `DATABASE_URL` uses a relative path (`file:./...`) in the Docker environment
- The volume is mounted to a directory that doesn't match the path in `DATABASE_URL`
- Data appears intact after container restart but disappears after `docker compose down`

**Phase to address:**
Docker Compose phase — set `DATABASE_URL` as an absolute path in the production environment config from the start.

---

### Pitfall 6: `NEXT_PUBLIC_APP_URL` Is Baked In at Build Time — Can't Change Without Rebuild

**What goes wrong:**
`NEXT_PUBLIC_*` environment variables in Next.js are inlined into the JavaScript bundle at `next build` time. The current `.env` has `NEXT_PUBLIC_APP_URL="http://localhost:3000"`. If the Docker image is built without overriding this variable (via build ARG), the deployed container serves a `NEXT_PUBLIC_APP_URL` pointing to `localhost:3000` — which affects any client-side code that constructs absolute URLs (e.g., Better Auth's `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` must match for OAuth redirects, session callbacks, etc.).

Additionally, `BETTER_AUTH_URL` is a server-side env var that can be overridden at runtime, but `NEXT_PUBLIC_APP_URL` cannot. If they diverge in production, auth flows break.

**Why it happens:**
Developers see environment variables in docker-compose.yml and assume they apply to the build. Docker `environment:` keys are runtime-only — they do not affect `next build`. Build-time variables require `ARG` + `ENV` in the Dockerfile.

**How to avoid:**
Pass the production URL as a Docker build argument:
```dockerfile
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
```
In docker-compose.yml's `build:` section:
```yaml
build:
  args:
    NEXT_PUBLIC_APP_URL: "https://your-server-hostname"
```
Document that rebuilding the image is required when the server hostname changes.

**Warning signs:**
- `NEXT_PUBLIC_APP_URL` only appears in docker-compose.yml under `environment:` (not `build: args:`)
- Better Auth session callbacks fail with "invalid redirect URI" in production
- Browser DevTools shows `NEXT_PUBLIC_APP_URL` is still `localhost:3000` in the bundled JS

**Phase to address:**
Dockerfile phase — handle build-time vs. runtime env var distinction explicitly. Add NEXT_PUBLIC build ARG before any other env var work.

---

### Pitfall 7: `better-sqlite3` Native Binary Incompatible with Alpine Linux (musl vs. glibc)

**What goes wrong:**
`better-sqlite3` is a native Node.js addon compiled against a specific C library. If the Dockerfile uses an Alpine-based image (`node:alpine`, `node:20-alpine`) for the runner stage but the builder stage compiles against glibc (Debian/Ubuntu), the native `.node` binary copied to the runner stage will fail with "Error relocating better_sqlite3.node" or a silent SIGILL crash because Alpine uses musl libc, not glibc.

Even if both stages use Alpine, `npm ci` in the builder stage must compile the native addon against musl — which requires build tools (`python3`, `make`, `g++`, `sqlite-dev`) to be present. Missing build tools cause `npm ci` to fall back to prebuilt binaries that may not exist for Alpine.

**Why it happens:**
Alpine is the default "small Docker image" choice. The incompatibility is not obvious until runtime. The npm install appears to succeed (prebuilt binary is downloaded), but the binary is for a different libc.

**How to avoid:**
Use Debian slim images for both builder and runner stages:
```dockerfile
FROM node:20-slim AS builder
FROM node:20-slim AS runner
```
This avoids the musl/glibc mismatch entirely. The size difference between alpine and slim is ~20MB — acceptable for a self-hosted app. If Alpine is required, install build tools in the builder stage and rebuild `better-sqlite3` from source: `npm rebuild better-sqlite3`.

**Warning signs:**
- Builder uses `node:20` (Debian) but runner uses `node:alpine`
- Container startup fails with `Error: Could not locate the bindings file` or `Error relocating better_sqlite3.node: fcntl64: symbol not found`
- The error appears only when running the container, not during build

**Phase to address:**
Dockerfile phase — choose `node:20-slim` for both stages as the first decision. Document this in the Dockerfile comment.

---

### Pitfall 8: `prisma` CLI Not Available in the Runner Stage for Migration Execution

**What goes wrong:**
`prisma` is a dev dependency (`"prisma": "^7.4.1"` in `devDependencies`). In a multi-stage Docker build, the runner stage installs only production dependencies (`npm ci --omit=dev`), so the `prisma` CLI binary is not present. The entrypoint script that runs `npx prisma migrate deploy` or `prisma migrate deploy` will fail with "command not found" at container startup.

**Why it happens:**
Developers correctly separate dev and prod dependencies for a lean image. The Prisma CLI is a dev tool — it's logical to exclude it. But `prisma migrate deploy` is a production operation that requires the CLI binary.

**How to avoid:**
Two options:
1. **Move `prisma` to `dependencies`** (not `devDependencies`) — acceptable because the binary is small and necessary for deployment
2. **Copy the prisma binary from the builder stage** into the runner:
   ```dockerfile
   COPY --from=builder /app/node_modules/.bin/prisma ./node_modules/.bin/prisma
   COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
   ```

Option 1 is simpler and less fragile. The Prisma documentation recommends this for production deployments.

**Warning signs:**
- `prisma` is only in `devDependencies` and the runner stage uses `--omit=dev`
- Entrypoint script fails with `sh: prisma: command not found`
- Migrations never run but the app starts (if entrypoint lacks `set -e`)

**Phase to address:**
Dockerfile phase — move `prisma` to `dependencies` or explicitly copy it to the runner stage. Check this before writing the entrypoint script.

---

### Pitfall 9: `prisma migrate deploy` Fails on Existing Data (Migration Drift)

**What goes wrong:**
This app has 6+ migrations applied against `dev.db` in development. When Docker is deployed for the first time with an existing database (e.g., copying `dev.db` as the initial data), `prisma migrate deploy` checks the `_prisma_migrations` table against the migration files. If any migration file on disk has been edited after it was applied (drift), Prisma refuses to proceed with: "migrate found failed migrations in the target database, new migrations will not be applied." The container fails to start.

This can also happen if the `prisma/migrations/` directory is not copied into the Docker image, causing Prisma to think there are no migrations to apply against a database that has a full schema.

**Why it happens:**
Development databases accumulate migration history. The migration files are the source of truth for schema state. Any mismatch between the file content and the recorded checksum in `_prisma_migrations` is treated as drift. Also, developers sometimes forget to include `COPY prisma ./prisma` in the Dockerfile.

**How to avoid:**
Always copy the full `prisma/` directory into the Docker image:
```dockerfile
COPY prisma ./prisma
```
Never edit migration files after they have been applied — add new migrations instead. If drift exists, use `prisma migrate resolve --applied <migration_name>` to mark the migration as applied without re-running it. Document: "migration files are immutable after creation."

When deploying an existing `dev.db` as initial data, ensure its `_prisma_migrations` table matches the migrations directory checksum. Test with `prisma migrate status` locally first.

**Warning signs:**
- Container starts then immediately exits with Prisma migration error
- `prisma/` directory is not in the Dockerfile COPY instructions
- A migration file was edited (e.g., to fix a typo) after it was applied to `dev.db`

**Phase to address:**
Dockerfile phase — copy `prisma/` explicitly. Docker Compose verification phase — run `docker compose run app prisma migrate status` before first full deployment.

---

### Pitfall 10: `.env` File Committed with Real Secrets — Or `.env` Not Available at All in Docker

**What goes wrong:**
Two opposite failure modes:
1. **Over-sharing:** `.env` is copied into the Docker image via `COPY . .` — `BETTER_AUTH_SECRET` and any future API keys are baked into the image layer history and visible to anyone with access to the image
2. **Under-sharing:** `.env` is not provided to the container, so `BETTER_AUTH_SECRET` is empty, causing all sessions to fail with signature verification errors. The app appears to start but no one can log in.

**Why it happens:**
`COPY . .` is the default first-draft Dockerfile pattern. `.env` sits in the project root. Without a `.dockerignore`, it gets copied. Conversely, when developers carefully add `.env` to `.dockerignore` (correct), they forget to provide the values via `docker-compose.yml` environment config, leaving the container with no secrets.

**How to avoid:**
Add `.env` and `.env.*` (except `.env.example`) to `.dockerignore`:
```
.env
.env.*
!.env.example
```
Provide all required environment variables in `docker-compose.yml` under `environment:` (for non-public secrets) or reference them from the host environment with `${VARIABLE_NAME}` syntax. Document the required variables in `.env.example` and in the deployment README section.

**Warning signs:**
- `.dockerignore` does not exist or does not include `.env`
- `docker history <image>` reveals environment variable values
- All logins fail with auth errors in production despite the app starting

**Phase to address:**
Dockerfile phase — create `.dockerignore` as the first file, before writing the Dockerfile.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Running `prisma migrate deploy` at build time (RUN) | Simpler Dockerfile | Fails — DATABASE_URL and volume unavailable at build time | Never |
| Relative `DATABASE_URL` (`file:./dev.db`) in Docker | No config change needed | Database created inside container filesystem; data lost on restart | Never in production |
| Bind mount for SQLite volume | Easy to inspect data on host | UID mismatch causes permission failures; not portable | Dev-only; use named volume in production |
| Copying `.env` into Docker image | No separate secrets config needed | Secrets baked into image layers; security violation | Never |
| Alpine base image without musl awareness | Smaller image (~20MB) | `better-sqlite3` native binary crashes on startup | Only if you explicitly rebuild native addons against musl |
| `prisma` in devDependencies only | Slightly leaner prod install | Entrypoint script fails: `prisma: command not found` | Never — move to dependencies or copy binary |
| No entrypoint script — start directly with `node server.js` | One fewer file | Migrations never run; schema drift accumulates silently | Never for an app with Prisma migrations |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Next.js standalone + Docker | Copying only `.next/standalone/` | Always copy `.next/standalone/`, `.next/static/`, and `public/` as three separate COPY commands |
| Prisma custom output (`src/generated/prisma`) | Assuming Next.js nft traces include it automatically | Verify the generated path is in `.next/standalone/` after build; add explicit COPY if missing |
| `better-sqlite3` native addon | Using `node:alpine` runner | Use `node:20-slim` (Debian) for both builder and runner stages |
| Prisma CLI at runtime | `prisma` in devDependencies | Move `prisma` to `dependencies` so it's present in the runner stage |
| `NEXT_PUBLIC_*` variables | Providing only in docker-compose `environment:` | Must be passed as Docker build ARGs to be inlined at `next build` time |
| SQLite WAL files | Volume mounts the `.db` file only | Volume must mount the containing directory; SQLite creates `depot.db-wal` and `depot.db-shm` alongside the main file |
| `prisma migrate deploy` exit codes | No `set -e` in entrypoint | Use `set -e`; migration failure must stop container startup, not be silently ignored |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| SQLite on a networked filesystem (NFS, Docker overlay network) | `SQLITE_IOERR_LOCK` or database corruption | Use named volumes backed by local disk, never NFS mounts | Immediately under any write load |
| Multiple container replicas writing to the same SQLite file | Intermittent `database is locked` errors | SQLite is single-writer; only run one container instance — enforced by `docker compose scale app=1` | On first multi-replica deployment |
| WAL mode on a Docker volume using a hypervisor filesystem | Silent database corruption over time | Named volumes use host filesystem directly (reliable); avoid volume drivers that use network or VM storage for SQLite | Only on cloud VMs with network-attached storage |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| `.env` not in `.dockerignore` | `BETTER_AUTH_SECRET` and API keys in image layer history | Add `.env` and `.env.*` to `.dockerignore` on day one |
| Running container as root (no `USER node`) | Container breakout has root access on host | Add `USER node` in the Dockerfile runner stage |
| Exposing SQLite data directory as a world-readable bind mount | Any host process can read session tokens, passwords, and transaction history from the DB file | Use named volumes or set strict `chmod 700` on the bind mount directory |
| Hardcoding `BETTER_AUTH_SECRET` in docker-compose.yml | Secret visible in version control | Use `${BETTER_AUTH_SECRET}` referencing host env, or a `.env` file excluded from git |
| Not setting `HOSTNAME=0.0.0.0` for the Next.js server | Container listens on `127.0.0.1` only; health checks and proxy connections fail | Set `ENV HOSTNAME=0.0.0.0` in the Dockerfile or entrypoint |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| App starts before migrations complete | Users see 500 errors during the ~1s migration window on startup | Use entrypoint `set -e` so the server only starts after migrations succeed |
| No health check in docker-compose.yml | Load balancers route traffic to a not-yet-ready container | Add `healthcheck: test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]` |
| Data directory not pre-created with correct permissions | First deployment fails on permission error; users see nothing | Document `mkdir -p ./data && chown 1000:1000 ./data` as a pre-deployment step for bind mounts |

---

## "Looks Done But Isn't" Checklist

- [ ] **Standalone assets:** `docker run --rm <image> ls .next/static public` — both directories exist and are non-empty
- [ ] **Database persistence:** `docker compose down && docker compose up` — data survives the restart cycle (named volume, not container filesystem)
- [ ] **DATABASE_URL path:** `docker compose run --rm app env | grep DATABASE_URL` — value is an absolute path pointing into the volume mount directory, not `file:./dev.db`
- [ ] **Migrations run at startup:** Container logs show `prisma migrate deploy` output before `server.js` starts — not "command not found"
- [ ] **Prisma client accessible:** App responds to `/api/depots` or similar DB route without import errors — confirms `src/generated/prisma` is present in the runner stage
- [ ] **Secrets not in image:** `docker history <image>` shows no environment variable values — `.dockerignore` includes `.env`
- [ ] **Public URL baked in:** Client-side `NEXT_PUBLIC_APP_URL` matches the production hostname — check in browser DevTools network tab for auth callback URLs
- [ ] **Container user:** `docker run --rm <image> whoami` returns `node` (or non-root) — not `root`
- [ ] **Migration status clean:** `docker compose run --rm app npx prisma migrate status` shows "Database schema is up to date" — no drift, no failed migrations

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Static assets missing (`public/`, `.next/static/`) | LOW | Add the two missing COPY commands to Dockerfile; rebuild image |
| Prisma client missing in runner stage | LOW | Add `COPY --from=builder /app/src/generated ./src/generated` to runner stage; rebuild |
| Database created inside container, data lost | HIGH (data loss if production) | Stop container; copy DB from container before removal: `docker cp <cid>:/app/dev.db ./data/`; fix DATABASE_URL; restart with named volume |
| Permission denied on volume mount | LOW | `docker compose down`; `chown -R 1000:1000 ./data/`; `docker compose up` |
| Migration failed → container won't start | MEDIUM | `docker compose run --rm app npx prisma migrate resolve --applied <migration>`; restart |
| `better-sqlite3` binary incompatible (Alpine) | LOW | Switch base image to `node:20-slim` in Dockerfile; rebuild |
| Secrets baked into image | HIGH (security) | Revoke and rotate `BETTER_AUTH_SECRET`; rebuild image with `.dockerignore` fix; audit who had image access |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Standalone missing `public/` and `.next/static/` | Dockerfile authoring | `ls .next/static public` inside running container is non-empty |
| Prisma custom output path not in runner stage | Dockerfile authoring | App DB routes respond without import errors |
| Migrations at build time vs. entrypoint | Dockerfile authoring | `RUN prisma migrate` absent from Dockerfile; `entrypoint.sh` present with `set -e` |
| SQLite volume UID permissions | Docker Compose configuration | `docker compose down && up` retains data; no EACCES on first start |
| Relative `DATABASE_URL` losing data on restart | Docker Compose configuration | Data survives `docker compose down && up` |
| `NEXT_PUBLIC_APP_URL` baked with wrong URL | Dockerfile authoring | Browser auth callbacks use production hostname |
| `better-sqlite3` Alpine incompatibility | Dockerfile base image selection | Container starts without binary relocation errors |
| `prisma` CLI missing in runner stage | Dockerfile dependency audit | Entrypoint migration step succeeds |
| Migration drift on existing database | Docker Compose + deployment docs | `prisma migrate status` shows clean state before first deploy |
| Secrets in image layers | Dockerfile + `.dockerignore` | `docker history` reveals no secret values |

---

## Sources

- Next.js standalone output docs (fetched 2026-03-12): https://nextjs.org/docs/app/api-reference/config/next-config-js/output — official confirmation that `public/` and `.next/static/` must be manually copied
- Prisma Docker guide (fetched 2026-03-12): https://www.prisma.io/docs/guides/docker — `prisma migrate deploy` in entrypoint, not build step
- GitHub: `better-sqlite3` Docker Alpine issues: https://github.com/WiseLibs/better-sqlite3/discussions/1270 — musl vs. glibc binary incompatibility
- GitHub: Next.js standalone missing node_modules: https://github.com/vercel/next.js/issues/56357 — confirmed `outputFileTracingIncludes` workaround
- GitHub: Next.js NEXT_PUBLIC build-time vs. runtime: https://github.com/vercel/next.js/discussions/17641 — build ARG required for public vars
- GitHub: `SqliteError: database is locked` in Next.js + Docker: https://github.com/WiseLibs/better-sqlite3/issues/1155 — WAL mode and volume recommendations
- GitHub: Prisma custom output path Docker issue: https://github.com/prisma/prisma/discussions/24528 — "Unable to use @prisma/client with NextJS + Docker"
- GitHub: Prisma failed migrations lock: https://community.fly.io/t/failed-prisma-migration-locks-out-machines/16178 — `migrate resolve` recovery
- Codebase: `/home/martin/prsnl_wlth/prisma/schema.prisma` — confirmed `output = "../src/generated/prisma"` custom path
- Codebase: `/home/martin/prsnl_wlth/.env.example` — confirmed `DATABASE_URL="file:./dev.db"` relative path in current config
- Codebase: `/home/martin/prsnl_wlth/package.json` — confirmed `prisma` in `devDependencies`; `better-sqlite3` in `dependencies`
- Codebase: `src/generated/prisma/` — confirmed generated client exists at custom path, must be handled in Docker build

---
*Pitfalls research for: Docker containerization of Next.js 16 + Prisma 7 + SQLite (Depot Manager v2.3)*
*Researched: 2026-03-12*
