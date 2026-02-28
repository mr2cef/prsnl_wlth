---
phase: 01-foundation
plan: "02"
subsystem: auth
tags: [better-auth, prisma, sqlite, next-js, session, admin, route-protection]

# Dependency graph
requires:
  - phase: 01-01
    provides: "Next.js 16 scaffold, Prisma 7 schema with Better Auth models, src/generated/prisma client"
provides:
  - "Better Auth server instance (src/lib/auth.ts) with emailAndPassword.disableSignUp=true and admin plugin"
  - "Better Auth React client (src/lib/auth-client.ts) with adminClient plugin"
  - "Prisma singleton (src/lib/prisma.ts) using @prisma/adapter-better-sqlite3 (Prisma 7 adapter pattern)"
  - "Next.js catch-all auth route (src/app/api/auth/[...all]/route.ts) via toNextJsHandler"
  - "Route protection proxy (src/proxy.ts) redirecting unauthenticated users to /login"
  - "POST /api/auth/sign-up/email returns 400 (public signup disabled)"
  - "GET /api/auth/get-session returns 200 (auth API reachable)"
  - "Unauthenticated GET /dashboard returns 307 redirect to /login"
affects: [03-depot-core, 04-market-data, 05-analytics, 06-watchlist, 07-dcf, 08-dividends]

# Tech tracking
tech-stack:
  added:
    - "@prisma/adapter-better-sqlite3 7.4.1 (Prisma 7 requires driver adapter for SQLite)"
    - "better-sqlite3 12.6.2 (native SQLite driver for Prisma adapter)"
  patterns:
    - "Prisma 7 adapter pattern: PrismaBetterSqlite3 adapter passed to new PrismaClient({adapter}) — no direct datasource URL in client"
    - "Better Auth disableSignUp: emailAndPassword.disableSignUp=true blocks POST /api/auth/sign-up/email with 400"
    - "Next.js 16 proxy pattern: src/proxy.ts exports async function proxy (NOT middleware.ts/middleware)"
    - "Better Auth admin plugin: enables auth.api.createUser server-side for invite-only user creation"
    - "Session cookie cache: 7-day maxAge via session.cookieCache.maxAge"

key-files:
  created:
    - "src/lib/prisma.ts"
    - "src/lib/auth.ts"
    - "src/lib/auth-client.ts"
    - "src/app/api/auth/[...all]/route.ts"
    - "src/proxy.ts"
  modified:
    - ".env.example (added NEXT_PUBLIC_APP_URL)"
    - "package.json (added @prisma/adapter-better-sqlite3, better-sqlite3)"
    - "pnpm-lock.yaml"

key-decisions:
  - "Prisma 7 requires a SqlDriverAdapterFactory — cannot call new PrismaClient() without adapter or accelerateUrl; used @prisma/adapter-better-sqlite3"
  - "better-sqlite3 native bindings must be compiled (node-gyp rebuild) — pnpm blocks build scripts by default"
  - "Prisma client import path: @/generated/prisma/client (not @prisma/client) because Prisma 7 outputs to src/generated/prisma"
  - "DATABASE_URL file: prefix stripped for PrismaBetterSqlite3 constructor (expects filesystem path, not file: URI)"

patterns-established:
  - "Auth imports from @/lib/auth (server) or @/lib/auth-client (client) — not directly from better-auth"
  - "Prisma imports from @/lib/prisma — singleton avoids connection pool exhaustion in Next.js hot-reload"
  - "Protected routes: proxy checks session via auth.api.getSession(headers), redirects to /login with callbackUrl param"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03, AUTH-04]

# Metrics
duration: 9min
completed: 2026-02-22
---

# Phase 1 Plan 2: Authentication Setup Summary

**Better Auth invite-only auth with disabled public signup, 7-day cookie sessions, admin plugin, and Next.js 16 proxy route protection using @prisma/adapter-better-sqlite3 for Prisma 7 SQLite connectivity**

## Performance

- **Duration:** 9 min
- **Started:** 2026-02-22T21:17:16Z
- **Completed:** 2026-02-22T21:25:51Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments
- Better Auth server wired to Prisma SQLite via adapter pattern; public signup disabled (emailAndPassword.disableSignUp=true returns 400)
- Better Auth React client with adminClient plugin for admin UI interactions
- Next.js catch-all route at /api/auth/[...all] via toNextJsHandler
- Route protection proxy (src/proxy.ts) — unauthenticated /dashboard returns 307 redirect to /login; /api/auth/* passes through
- Auth API returns 200 at /api/auth/get-session; all auth endpoints functional

## Task Commits

Each task was committed atomically:

1. **Task 1: Create Prisma singleton, Better Auth server + client, and API catch-all route** - `8c89868` (feat)
2. **Task 2: Create proxy.ts for route protection (Next.js 16)** - `3b3dfe8` (feat)

**Plan metadata:** (docs commit — see below)

## Files Created/Modified
- `src/lib/prisma.ts` - Prisma singleton using PrismaBetterSqlite3 adapter; safe for Next.js hot-reload
- `src/lib/auth.ts` - Better Auth server with disableSignUp=true, admin plugin, 7-day session cookie cache
- `src/lib/auth-client.ts` - Better Auth React client with adminClient plugin; reads NEXT_PUBLIC_APP_URL
- `src/app/api/auth/[...all]/route.ts` - Better Auth catch-all route via toNextJsHandler(auth)
- `src/proxy.ts` - Route protection: named export `proxy` (not `middleware`); redirects unauthenticated requests
- `.env.example` - Added NEXT_PUBLIC_APP_URL=http://localhost:3000
- `package.json` - Added @prisma/adapter-better-sqlite3 and better-sqlite3 dependencies
- `pnpm-lock.yaml` - Updated lock file

## Decisions Made
- **Prisma 7 adapter requirement:** New PrismaClient() in Prisma 7 requires either `adapter` or `accelerateUrl`. Used `@prisma/adapter-better-sqlite3` with native better-sqlite3 bindings (compiled via node-gyp).
- **Import path correction:** Prisma client is at `@/generated/prisma/client` not `@prisma/client` — Prisma 7 outputs to src/generated/prisma per 01-01 established pattern.
- **DATABASE_URL parsing:** PrismaBetterSqlite3 expects a filesystem path; stripped the `file:` prefix from DATABASE_URL env var.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fixed Prisma import path from @prisma/client to @/generated/prisma/client**
- **Found during:** Task 1 (TypeScript compilation)
- **Issue:** Plan's code sample used `import { PrismaClient } from "@prisma/client"` but Prisma 7 generated client is at `src/generated/prisma` (established in 01-01 with custom output path)
- **Fix:** Changed import to `import { PrismaClient } from "@/generated/prisma/client"`
- **Files modified:** `src/lib/prisma.ts`
- **Verification:** `tsc --noEmit` passes
- **Committed in:** `8c89868` (Task 1 commit)

**2. [Rule 3 - Blocking] Installed @prisma/adapter-better-sqlite3 and built better-sqlite3 native bindings**
- **Found during:** Task 1 (TypeScript compilation)
- **Issue:** Prisma 7's generated PrismaClientOptions requires either `adapter: SqlDriverAdapterFactory` or `accelerateUrl: string` — cannot instantiate PrismaClient without one. The plan assumed traditional `new PrismaClient({ log: [...] })` call which TypeScript rejects.
- **Fix:** Installed `@prisma/adapter-better-sqlite3@7.4.1` and `better-sqlite3@12.6.2` via pnpm; rebuilt better-sqlite3 native bindings via `node-gyp rebuild` (pnpm blocked build scripts by default); updated prisma.ts to use `PrismaBetterSqlite3` adapter
- **Files modified:** `src/lib/prisma.ts`, `package.json`, `pnpm-lock.yaml`
- **Verification:** `tsc --noEmit` passes; dev server starts; auth endpoints respond correctly
- **Committed in:** `8c89868` (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 bug adaptation, 1 blocking dependency issue)
**Impact on plan:** Both auto-fixes necessary due to Prisma 7 breaking changes from the traditional PrismaClient instantiation pattern. The Prisma 7 adapter pattern is now established for all future plans.

## Issues Encountered
- better-sqlite3 build scripts blocked by pnpm by default — needed `node-gyp rebuild` directly on the package directory
- Node.js v25.6.1 is newer than Prisma's official support matrix but works correctly

## User Setup Required
None - auth runs with the existing SQLite database. No external service configuration required.

## Next Phase Readiness
- Auth backend fully functional: signup blocked, session cookies working, route protection active
- Admin plugin installed — `auth.api.createUser` available server-side for invite-only user creation
- Ready for Phase 1 Plan 3: Login page UI and user creation admin flow
- Note: `src/proxy.ts` is active for all routes; future protected routes are automatically covered without additional middleware config

---
*Phase: 01-foundation*
*Completed: 2026-02-22*

## Self-Check: PASSED

- FOUND: src/lib/prisma.ts
- FOUND: src/lib/auth.ts
- FOUND: src/lib/auth-client.ts
- FOUND: src/app/api/auth/[...all]/route.ts
- FOUND: src/proxy.ts
- FOUND: .planning/phases/01-foundation/01-02-SUMMARY.md
- FOUND commit: 8c89868 (Task 1 — Better Auth server/client, Prisma singleton, API route)
- FOUND commit: 3b3dfe8 (Task 2 — proxy.ts route protection)
- VERIFIED: emailAndPassword.disableSignUp=true in auth.ts
- VERIFIED: export async function proxy in proxy.ts
- VERIFIED: toNextJsHandler(auth) in route.ts
- VERIFIED: POST /api/auth/sign-up/email returns 400 (signup blocked)
- VERIFIED: GET /dashboard returns 307 redirect (unauthenticated)
- VERIFIED: GET /api/auth/get-session returns 200
