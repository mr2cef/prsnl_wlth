# Phase 22: Docker Image & Build Infrastructure - Research

**Researched:** 2026-03-12
**Domain:** Docker multi-stage builds, Next.js standalone output, Prisma 7 migrations, SQLite in containers
**Confidence:** HIGH (most findings verified via official docs and official GitHub)

## Summary

This phase builds a Docker image for a Next.js 16 app using `output: "standalone"` with SQLite (better-sqlite3), Prisma 7 ORM, and a shell entrypoint that runs migrations and seeds admin on container start. The stack is well-trodden but Prisma 7 introduces a specific Docker complication: its `prisma.config.ts` requires dependencies not included in the Next.js standalone output's trimmed `node_modules`, so the runner stage must explicitly copy the full builder `node_modules` alongside the standalone artifacts. This is a known issue with no official lightweight solution yet (confirmed by Prisma maintainers, March 2026). The seed script (`scripts/seed-admin.ts`) must be compiled to plain JS in the builder stage since the project tsconfig has `noEmit: true` and excludes `scripts/`.

The `node:24-slim` (Debian glibc) base image is the correct choice — Alpine is incompatible with `better-sqlite3`'s prebuilt glibc binaries. better-sqlite3 12.6.2 ships prebuilt binaries for Node 24 (fixed in 12.1.0 via issue #1384/#1385 — confirmed resolved). The official Vercel Next.js Docker example (fetched 2026-03-12) uses `node:24.13.0-slim` with exactly the three-stage pattern and three COPY commands in runner.

**Primary recommendation:** Use the official Vercel next.js standalone Dockerfile pattern as the base, add prisma-specific COPY commands (full `node_modules` from builder for prisma CLI), compile seed script with `tsc --outDir`, and run everything from a `entrypoint.sh` with `set -e`.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Data storage strategy:**
- Named volume vs bind mount: Claude's discretion (small VPS deployment)
- Data persists by default across `docker compose down` — only destroyed with `-v` flag
- Document manual backup via `docker cp` in README

**Entrypoint behavior:**
- Shell script (entrypoint.sh) — standard Docker pattern
- Log key steps only: "Running migrations...", "Seeding admin...", "Starting server on :3000"
- `set -e` in entrypoint — container exits with error if migration or seed fails
- No wait/health check delay — SQLite is a local file, no network DB to wait for

**Admin seed on first start:**
- Reuse existing `scripts/seed-admin.ts` — already idempotent (checks for existing admin)
- Add `mustChangePassword: true` on the default admin user — consistent with admin-created users
- Runs on every container start but is a no-op after first successful seed
- Default credentials: `admin@depot.local` / `admin1234`

**trustedOrigins fix:**
- Read trusted origin from `BETTER_AUTH_URL` env var (not hardcoded)
- Strict mode: only trust what's explicitly configured (no automatic localhost inclusion in production)
- In development (`NODE_ENV=development`), fall back to `http://localhost:3000` and `http://127.0.0.1:3000`
- In production, require `BETTER_AUTH_URL` — fail at `auth.ts` import time if missing
- Validation happens in auth.ts at module load (not in entrypoint)
- This auth.ts change is part of Phase 22 (required for Docker to work on non-localhost)

**Base image & Dockerfile structure:**
- `node:24-slim` (Debian) for all stages — Alpine's musl libc is incompatible with `better-sqlite3`
- 3 stages: deps → builder → runner
- Target: as small as possible for final image

**Env var strategy:**
- `NEXT_PUBLIC_APP_URL`: Docker build ARG with default `http://localhost:3000` — override with `--build-arg` for production
- `BETTER_AUTH_SECRET`: Runtime env var, no default — must be set in compose or .env. Document as required.
- `BETTER_AUTH_URL`: Runtime env var — required in production, defaults to localhost in dev
- `FINNHUB_API_KEY`: Optional — app starts without it, Finnhub features just won't work
- `DATABASE_URL`: Set in compose, points to volume-mounted SQLite path

**Prisma in runner stage:**
- Move `prisma` from devDependencies to dependencies — ensures `prisma migrate deploy` works in production
- Prisma schema/migrations and generated client path — Claude's discretion on what to copy to runner

**Seed script packaging:**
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

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DOCK-01 | App builds as a multi-stage Docker image with `output: "standalone"` (~150-200 MB) | Next.js standalone mode documented; 3-stage pattern identified; size depends on node_modules copy strategy for Prisma |
| DOCK-03 | `.dockerignore` excludes node_modules, .next, dev.db, .env from build context | Standard Docker pattern; exact entries identified |
| DEPL-01 | Entrypoint script runs `prisma migrate deploy` on every container start (idempotent) | Prisma 7 requires full node_modules copy for migrate deploy CLI; entrypoint.sh with set -e pattern confirmed |
| DEPL-02 | Entrypoint script runs admin seed on first start (creates default admin user) | seed-admin.ts must be compiled to JS in builder; run as `node seed-admin.js` in entrypoint |
| DEPL-03 | Entrypoint script exits with clear error if migration or seed fails | `set -e` in entrypoint.sh handles this natively |
| DEPL-04 | `BETTER_AUTH_URL` reads from environment (not hardcoded) for non-localhost deployments | Current auth.ts hardcodes localhost; rewrite with process.env.BETTER_AUTH_URL + dev fallback |
</phase_requirements>

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| node:24-slim | 24.13.0-slim | Base image (all stages) | Debian glibc; required for better-sqlite3 prebuilt binaries; Alpine incompatible |
| next | 16.1.6 | App framework | Already in project |
| prisma | 7.4.1 | Migration CLI | `prisma migrate deploy` runs idempotent migrations |
| @prisma/client | 7.4.1 | DB client | Already in project |
| better-sqlite3 | 12.6.2 | SQLite native driver | Node 24 prebuilt binaries available since v12.1.0 |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| dotenv | 17.3.1 | Env var loading in seed script | Compiled seed-admin.js uses `dotenv.config()` |
| @noble/hashes | (transitive) | Password hashing in seed | Already in runtime deps — no action needed |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| node:24-slim | node:24-alpine | Alpine is incompatible with better-sqlite3 glibc binaries — do not use |
| Shell entrypoint.sh | CMD inline in Dockerfile | Shell script is far more readable and debuggable for multi-step startup |
| Compile seed-admin.ts with tsc | Keep tsx as runtime dep | tsx adds ~30MB; compile once in builder, run plain JS in runner |

**Installation (package.json changes only):**
```bash
npm install prisma dotenv
```
(moves `prisma` and `dotenv` from devDependencies to dependencies)

---

## Architecture Patterns

### Recommended Project Structure (new files)
```
/                       # project root
├── Dockerfile          # 3-stage multi-stage build
├── .dockerignore       # excludes node_modules, .next, dev.db, .env
├── entrypoint.sh       # runs migrations, seed, then starts server
├── scripts/
│   └── seed-admin.ts   # existing — add mustChangePassword: true
├── prisma.config.ts    # existing — already correct for Prisma 7
├── next.config.ts      # add output: "standalone"
└── src/lib/auth.ts     # change trustedOrigins to read BETTER_AUTH_URL
```

### Pattern 1: 3-Stage Next.js Standalone Dockerfile

**What:** deps → builder → runner. Deps stage installs all packages. Builder compiles Next.js and seeds script. Runner copies only what's needed to run.

**When to use:** Always for Next.js with standalone output.

**Key COPY commands in runner stage (verified from Vercel's official example, fetched 2026-03-12):**
```dockerfile
# Source: https://github.com/vercel/next.js/tree/canary/examples/with-docker
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
```

Note: `public/` is NOT included in `.next/standalone` automatically — it must be copied explicitly.

**Complete Dockerfile pattern:**
```dockerfile
# Source: Vercel official with-docker example (2026-03-12) + Prisma 7 adaptations
ARG NODE_VERSION=24.13.0-slim

# Stage 1: deps
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Stage 2: builder
FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Compile seed script to JS (tsconfig has noEmit:true, excludes scripts/)
RUN npx tsc --allowJs --module commonjs --target ES2017 \
    --moduleResolution node --esModuleInterop true \
    --resolveJsonModule true --outDir scripts/dist \
    --skipLibCheck true scripts/seed-admin.ts

ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
ENV NODE_ENV=production
RUN npm run build

# Stage 3: runner
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Next.js standalone artifacts
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
RUN mkdir .next && chown nextjs:nodejs .next
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Prisma: schema + migrations + config (needed for prisma migrate deploy)
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts

# Prisma 7 requires its node_modules (not bundled in standalone)
# No official lightweight solution exists — copy required packages from builder
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/dotenv ./node_modules/dotenv
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/effect ./node_modules/effect
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/fast-check ./node_modules/fast-check
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/pure-rand ./node_modules/pure-rand
# Additional jiti/c12/valibot deps may be needed — test and add if prisma fails to load config

# Generated Prisma client (custom path: src/generated/prisma/)
COPY --from=builder --chown=nextjs:nodejs /app/src/generated ./src/generated

# Compiled seed script
COPY --from=builder --chown=nextjs:nodejs /app/scripts/dist ./scripts/dist

# Entrypoint
COPY --chown=nextjs:nodejs entrypoint.sh ./entrypoint.sh
RUN chmod +x entrypoint.sh

USER nextjs
EXPOSE 3000

ENTRYPOINT ["./entrypoint.sh"]
```

### Pattern 2: Entrypoint Shell Script

**What:** Shell script with `set -e` that runs migrations, seed, then starts the server.

**Critical:** `set -e` means any command failure exits immediately — fulfills DEPL-03.

```bash
#!/bin/sh
set -e

echo "Running migrations..."
npx prisma migrate deploy

echo "Seeding admin..."
node scripts/dist/seed-admin.js

echo "Starting server on :3000"
exec node server.js
```

### Pattern 3: NEXT_PUBLIC_APP_URL as Build ARG

**What:** `NEXT_PUBLIC_*` variables are baked into the JS bundle at build time. They cannot be changed at runtime after build.

**Critical implication:** The URL must be known before `docker build`. Override with `--build-arg NEXT_PUBLIC_APP_URL=https://myapp.com` for production.

```dockerfile
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ENV NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL}
# Must appear BEFORE `RUN npm run build`
```

### Pattern 4: trustedOrigins from Environment

**What:** `auth.ts` currently hardcodes `["http://localhost:3000", "http://127.0.0.1:3000"]`. In production Docker, the request comes from a different origin, so Better Auth rejects the session.

```typescript
// src/lib/auth.ts — updated trustedOrigins
function getTrustedOrigins(): string[] {
  if (process.env.NODE_ENV === "development") {
    return ["http://localhost:3000", "http://127.0.0.1:3000"];
  }
  const url = process.env.BETTER_AUTH_URL;
  if (!url) {
    throw new Error(
      "BETTER_AUTH_URL environment variable is required in production. " +
      "Set it to your app's public URL (e.g. http://your-server-ip:3000)"
    );
  }
  return [url];
}

export const auth = betterAuth({
  // ...
  trustedOrigins: getTrustedOrigins(),
  // ...
});
```

### Pattern 5: Seed Script Compilation

**What:** `tsconfig.json` has `noEmit: true` and excludes `scripts/`. Cannot use project tsconfig for compilation. Must invoke `tsc` with inline flags or a separate tsconfig.

**Why compile rather than keep tsx:** tsx adds ~30MB to the runner image. Plain JS has zero overhead.

**Approach:** Use `npx tsc` with explicit flags in the Dockerfile builder stage. The seed script uses:
- `import { PrismaClient } from "../src/generated/prisma/client"` — path works from scripts/ dir
- `import * as dotenv from "dotenv"` — dotenv must be in dependencies (not devDependencies)
- `import { scryptAsync } from "@noble/hashes/scrypt.js"` — already in runtime deps

**The `mustChangePassword: true` addition:** Add to the `prisma.user.create()` call at line 63-71 of `scripts/seed-admin.ts`.

### Anti-Patterns to Avoid

- **Alpine base image:** `better-sqlite3` uses glibc prebuilt binaries — musl (Alpine) is incompatible. Use `node:24-slim` (Debian) for all stages.
- **`prisma migrate dev` in production:** Only `prisma migrate deploy` is safe in production (no shadow DB, no interactive prompts).
- **Hardcoded `BETTER_AUTH_URL`:** Current code breaks Docker deployments — must be env-driven.
- **`NEXT_PUBLIC_APP_URL` as runtime env:** It's baked at build time; setting it in docker-compose.yml at runtime has no effect.
- **Copying entire node_modules to runner:** While tempting as a workaround for the Prisma 7 issue, it defeats the purpose of standalone mode (400-800 MB vs ~200 MB). Selectively copy only Prisma-related packages.
- **Running seed with tsx in runner:** Requires tsx in production image. Compile to JS in builder instead.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Migration tracking | Custom SQL migration runner | `prisma migrate deploy` | Handles migration history, ordering, idempotency, lock files |
| Password hashing | Custom scrypt implementation | Existing `@noble/hashes` in seed-admin.ts | Already correct — don't touch |
| Container startup ordering | Custom wait loops | None needed — SQLite is local file | No network DB to wait for |
| Non-root execution | Custom user setup | `addgroup`/`adduser` + `USER nextjs` | Standard Dockerfile pattern |

**Key insight:** The existing `seed-admin.ts` already handles idempotency correctly — if admin exists, it exits cleanly. Don't rebuild this logic.

---

## Common Pitfalls

### Pitfall 1: Prisma 7 CLI Missing Dependencies in Standalone Runner
**What goes wrong:** `prisma migrate deploy` fails at container start with module resolution errors because `prisma.config.ts` needs packages not included in `.next/standalone/node_modules`.
**Why it happens:** Next.js standalone traces only app dependencies. The Prisma CLI (`prisma` package) and its runtime loader (`jiti`, `c12`, `effect`, `valibot`, etc.) are not traced as app dependencies.
**How to avoid:** Explicitly copy the required packages from builder to runner (see Dockerfile pattern). If you encounter additional missing module errors, add the offending package to the COPY list.
**Warning signs:** `Cannot find module 'X'` errors in container logs from `prisma migrate deploy`.

### Pitfall 2: NEXT_PUBLIC_APP_URL Is Build-Time Only
**What goes wrong:** App deployed with wrong URL — API calls fail, auth redirects break.
**Why it happens:** `NEXT_PUBLIC_*` variables are inlined into the JS bundle during `next build`. Setting them in compose at runtime has no effect.
**How to avoid:** Pass as Docker build ARG. Document that `NEXT_PUBLIC_APP_URL` must be set BEFORE `docker compose build`.
**Warning signs:** Auth redirects go to localhost even when accessed from a different host.

### Pitfall 3: BETTER_AUTH_URL Not Set in Production
**What goes wrong:** Auth module throws at startup or sessions are rejected.
**Why it happens:** The new trustedOrigins logic requires `BETTER_AUTH_URL` in production.
**How to avoid:** Validate `BETTER_AUTH_URL` at auth.ts module load time (fail fast). Document it as required in `.env.example`.
**Warning signs:** Server fails to start with `BETTER_AUTH_URL environment variable is required` error.

### Pitfall 4: Prisma Custom Output Path Not Copied
**What goes wrong:** App starts but Prisma client import fails.
**Why it happens:** `prisma/schema.prisma` sets `output = "../src/generated/prisma"`. The standalone build may not include this path.
**How to avoid:** Explicitly `COPY --from=builder /app/src/generated ./src/generated` in runner stage.
**Warning signs:** `Cannot find module '@/generated/prisma/client'` at runtime.

### Pitfall 5: better-sqlite3 Binary Architecture Mismatch
**What goes wrong:** `better-sqlite3` fails to load in container.
**Why it happens:** Binary compiled for host CPU arch (e.g., arm64 dev machine) copied into x86_64 container, or vice versa.
**How to avoid:** Never copy `node_modules` from host into container. Always run `npm ci` inside the Docker builder stage. The Dockerfile pattern above handles this correctly.
**Warning signs:** `Error: /app/node_modules/better-sqlite3/build/Release/better_sqlite3.node: wrong ELF class`.

### Pitfall 6: .dockerignore Missing
**What goes wrong:** Build context includes `node_modules` (possibly 500MB+), `dev.db` (contains local data), `.env` (contains secrets), making builds slow and images potentially unsafe.
**How to avoid:** Create `.dockerignore` before running `docker build`.

### Pitfall 7: Seed Script Import Paths After Compilation
**What goes wrong:** Compiled `seed-admin.js` has import paths like `../src/generated/prisma/client` which resolve correctly relative to `scripts/` but may break if run from a different cwd in the container.
**How to avoid:** Ensure entrypoint.sh sets `WORKDIR` to `/app` (the project root) — all relative paths resolve from there. The WORKDIR in the runner stage must be `/app` consistently.

---

## Code Examples

### .dockerignore
```
# Source: DOCK-03 requirement + standard Docker practice
node_modules
.next
dev.db
.env
.env.local
.git
*.md
.planning
```

### next.config.ts Change
```typescript
// Source: https://nextjs.org/docs/app/api-reference/config/next-config-js/output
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

### seed-admin.ts: mustChangePassword Addition
```typescript
// scripts/seed-admin.ts — line 63-71 (user.create call)
await prisma.user.create({
  data: {
    id: userId,
    email: "admin@depot.local",
    name: "Admin",
    emailVerified: true,
    role: "admin",
    mustChangePassword: true,   // ADD THIS — consistent with admin-created users
    createdAt: now,
    updatedAt: now,
  },
});
```

### package.json Dependency Moves
```json
{
  "dependencies": {
    "prisma": "^7.4.1",      // MOVE from devDependencies
    "dotenv": "^17.3.1",     // MOVE from devDependencies
    // ... all other existing deps unchanged
  },
  "devDependencies": {
    // prisma removed from here
    // dotenv removed from here
    // ... all other devDeps unchanged
  }
}
```

### Named Volume (recommended over bind mount for VPS)
```yaml
# Rationale: Docker manages ownership — no UID mismatch issues
# Data survives: docker compose down (destroyed only with -v)
volumes:
  depot_data:   # named volume, Docker-managed

services:
  app:
    volumes:
      - depot_data:/app/data
    environment:
      DATABASE_URL: "file:/app/data/depot.db"
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `prisma generate` in runner | Generate in builder, COPY to runner | Prisma 5+ | No `prisma generate` needed at runtime |
| `--schema` flag on migrate deploy | `prisma.config.ts` (required) | Prisma 7.0 | Must copy prisma.config.ts to runner |
| Alpine base images for small size | Debian slim (node:24-slim) | better-sqlite3 glibc requirement | Alpine is incompatible |
| COPY public from source | Must copy from builder (not implicit) | Next.js standalone always | Explicit copy required |
| `trustedOrigins` hardcoded | Read from `BETTER_AUTH_URL` env | This phase | Enables non-localhost Docker deployments |

**Deprecated/outdated:**
- `prisma migrate dev` in Docker: unsafe in production, requires interactive mode
- `--url` flag on `prisma migrate deploy`: removed in Prisma 7, replaced by `prisma.config.ts`

---

## Open Questions

1. **Exact Prisma 7 node_modules packages needed**
   - What we know: `prisma`, `@prisma`, `dotenv`, `effect`, `fast-check`, `pure-rand` are confirmed needed. Additional packages like `valibot`, `pathe`, `jiti`, `c12` may be required.
   - What's unclear: The exact minimal list depends on the Prisma 7.4.1 dependency tree and which packages jiti needs to load `prisma.config.ts`.
   - Recommendation: Start with the confirmed list. If `prisma migrate deploy` fails with a module error, add the named package to the COPY list. Consider a test build as the first task in Wave 1.

2. **Non-root user in runner (Claude's discretion)**
   - What we know: Official Vercel example uses `node` user (uid 1001). Named volumes work fine with non-root if chown is applied.
   - What's unclear: Whether the named volume mount point `/app/data` needs explicit permissions set.
   - Recommendation: Use non-root `nextjs` user (matches Vercel example) with `--chown=nextjs:nodejs` on all COPY commands. Named volume will be owned by root initially — entrypoint must create `/app/data` dir with correct ownership or use a startup volume init step.

3. **Seed script tsc compilation flags**
   - What we know: The project tsconfig has `noEmit: true`, `moduleResolution: bundler`, excludes `scripts/`. Cannot reuse it.
   - What's unclear: Whether `moduleResolution: bundler` compiled to CommonJS (`--module commonjs`) will correctly resolve `@noble/hashes/scrypt.js` imports with `.js` extension.
   - Recommendation: Use `--module commonjs --moduleResolution node` for the seed compilation. Test the compiled output locally before committing the Dockerfile.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.x |
| Config file | `/home/martin/prsnl_wlth/vitest.config.ts` |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DOCK-01 | `docker build .` produces an image without errors | manual (build smoke) | `docker build --no-cache -t depot-test .` | ❌ Wave 0 — manual |
| DOCK-03 | .dockerignore excludes correct paths | unit | `npm test -- src/lib/__tests__/dockerignore.test.ts` | ❌ Wave 0 |
| DEPL-01 | `prisma migrate deploy` runs on container start | manual (integration) | `docker run --rm -e DATABASE_URL=file:/tmp/test.db depot-test` (observe logs) | ❌ Wave 0 — manual |
| DEPL-02 | Admin seed creates `admin@depot.local` | unit | `npm test -- src/lib/__tests__/seed-admin.test.ts` | ❌ Wave 0 |
| DEPL-03 | Container exits non-zero on migration failure | manual | inject bad DATABASE_URL, verify exit code 1 | ❌ Wave 0 — manual |
| DEPL-04 | `BETTER_AUTH_URL` env drives trustedOrigins | unit | `npm test -- src/lib/__tests__/auth-origins.test.ts` | ❌ Wave 0 |

**Note:** Most validation for this phase is inherently manual (Docker build and run). Unit tests for auth.ts trustedOrigins and seed-admin idempotency are automatable.

### Sampling Rate
- **Per task commit:** `npm test` (existing vitest suite, ~9 test files)
- **Per wave merge:** `npm test` + manual `docker build` smoke test
- **Phase gate:** Full vitest suite green + successful `docker build` + `docker run` shows correct startup logs before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/lib/__tests__/auth-origins.test.ts` — covers DEPL-04 (trustedOrigins env var logic)
- [ ] Manual Docker smoke test checklist — covers DOCK-01, DEPL-01, DEPL-02, DEPL-03

*(DOCK-03 test is optional — the .dockerignore is trivially auditable by inspection)*

---

## Sources

### Primary (HIGH confidence)
- [Vercel next.js with-docker example](https://github.com/vercel/next.js/tree/canary/examples/with-docker) — Dockerfile fetched directly (2026-03-12): exact COPY commands, node:24.13.0-slim base, 3-stage structure
- [Next.js deploying docs](https://nextjs.org/docs/app/getting-started/deploying) — confirmed Docker section, standalone mode reference
- [Prisma discussions #28759](https://github.com/prisma/prisma/discussions/28759) — Prisma 7 standalone Docker issue; packages required; no official lightweight solution
- [Prisma discussions #28973](https://github.com/prisma/prisma/discussions/28973) — cross-reference on Prisma + Next.js multistage without full node_modules
- [better-sqlite3 issue #1384](https://github.com/WiseLibs/better-sqlite3/issues/1384) — Node 24 prebuilt binary fix confirmed in 12.1.0+

### Secondary (MEDIUM confidence)
- [Prisma Docker guide](https://www.prisma.io/docs/guides/docker) — confirmed prisma.config.ts required for Prisma 7; schema + migrations must be in runner
- [Prisma upgrade to v7 docs](https://www.prisma.io/docs/orm/more/upgrade-guides/upgrading-versions/upgrading-to-prisma-7) — confirmed prisma.config.ts is new required config file
- [Jon Sharp: Next.js and Prisma in Docker](https://blog.jonrshar.pe/2024/Dec/24/nextjs-prisma-docker.html) — entrypoint pattern, npx prisma migrate deploy at startup

### Tertiary (LOW confidence)
- WebSearch results on NEXT_PUBLIC env var behavior — consistent with Next.js official docs, but not directly re-verified via Context7

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — verified from official Vercel example and project package.json
- Architecture patterns: HIGH — COPY commands from official Vercel Dockerfile; Prisma 7 issue documented in official GitHub
- Pitfalls: HIGH — Prisma 7 Docker issue confirmed by maintainers; binary arch issue is foundational Docker knowledge; build-time env var is documented Next.js behavior

**Research date:** 2026-03-12
**Valid until:** 2026-04-12 (stable infrastructure; Prisma 7 issue may get an official fix)
