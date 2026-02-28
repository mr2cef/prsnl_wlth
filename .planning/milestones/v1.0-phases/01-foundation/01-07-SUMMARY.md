---
phase: 01-foundation
plan: "07"
subsystem: auth
tags: [better-auth, prisma, bcrypt, scrypt, seed-script, human-verification]

# Dependency graph
requires:
  - phase: 01-02
    provides: Better Auth setup, Prisma adapter, session management
  - phase: 01-05
    provides: Login page and admin user creation UI
  - phase: 01-06
    provides: Depot CRUD UI (list, create, detail, settings)
provides:
  - Admin seed script for first-boot user creation
  - Human-verified end-to-end auth and depot flows
  - Confirmed: all AUTH-0x and DEPOT-0x requirements pass in real browser
affects: [02-stock-data-cache, all future phases (foundation verified)]

# Tech tracking
tech-stack:
  added: [tsx, bcryptjs (dev, replaced with scrypt for compatibility), @types/bcryptjs]
  patterns:
    - Seed scripts use direct Prisma + scrypt (Better Auth format) — never bcrypt in seed, as Better Auth uses scrypt for credential provider
    - One-time seed script pattern: check for existing admin before creating, log credentials, remind to change password

key-files:
  created:
    - scripts/seed-admin.ts
  modified: []

key-decisions:
  - "Seed script initially used bcrypt; Better Auth credential provider uses scrypt — seed fixed to use scrypt so admin login works without code change"
  - "Better Auth admin plugin requires banned/banReason/banExpires fields on User model — added via fix commit after seed revealed missing schema columns"

patterns-established:
  - "Seed pattern: direct Prisma write + scrypt hash matching Better Auth's internal format (not bcrypt)"
  - "Human verification checkpoint: present 23-item checklist covering auth, depot CRUD, visibility enforcement, and dark mode"

requirements-completed: [AUTH-01, AUTH-02, AUTH-03, AUTH-04, DEPOT-01, DEPOT-02, DEPOT-03, DEPOT-04, UI-01]

# Metrics
duration: ~5min (human verification time excluded)
completed: 2026-02-22
---

# Phase 1 Plan 7: Admin Seed Script and Human Verification Summary

**Admin seed script (scrypt hash, Better Auth compatible) created and all 23 Phase 1 verification checks confirmed passing in the browser — auth flows, depot CRUD, visibility enforcement, and dark mode all verified end-to-end.**

## Performance

- **Duration:** ~5 min (agent execution; human verification time excluded)
- **Started:** 2026-02-22
- **Completed:** 2026-02-22T22:10:57Z
- **Tasks:** 2 (1 auto, 1 human-verify checkpoint — approved)
- **Files modified:** 1

## Accomplishments

- Created `scripts/seed-admin.ts` for first-boot admin user creation using Prisma + scrypt (Better Auth compatible password hash format)
- Fixed schema to add `banned`/`banReason`/`banExpires` fields required by Better Auth admin plugin (revealed during seed execution)
- Fixed seed script to use scrypt instead of bcrypt (Better Auth uses scrypt for the credential provider — bcrypt hash would cause login failure)
- Human verified all 23 checks: login, logout, session persistence, invite-only signup, depot CRUD, per-depot visibility enforcement (private=404 for non-owner, public=readable by all authenticated users), admin guard, and dark mode with no FOUC on all pages

## Task Commits

Each task was committed atomically:

1. **Task 1: Seed admin user and start the application** - `64c10e1` (feat)
2. **Fix: use scrypt (Better Auth format) instead of bcrypt** - `6219036` (fix)
3. **Fix: add banned/banReason/banExpires fields required by Better Auth admin plugin** - `cf548e7` (fix)
4. **Task 2: Human verification** - Approved (no code commit — verification only)

## Files Created/Modified

- `/home/martin/opencode/depot_cc/scripts/seed-admin.ts` - One-time admin user seed script; creates admin@depot.local with scrypt-hashed password via direct Prisma write

## Decisions Made

- Seed script must use scrypt (not bcrypt) because Better Auth's credential provider stores and verifies passwords using scrypt internally. A bcrypt hash would produce a hash that Better Auth cannot verify on login.
- Better Auth admin plugin requires `banned`, `banReason`, and `banExpires` columns on the `User` model. These were missing from the initial schema and had to be added via a follow-up fix and migration.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Seed script used bcrypt; Better Auth requires scrypt**
- **Found during:** Task 1 (seed execution — admin user created but login failed)
- **Issue:** Plan specified bcrypt for hashing the seed password. Better Auth's credential provider uses scrypt internally, so a bcrypt hash cannot be verified on login.
- **Fix:** Replaced `bcryptjs` import with Node.js built-in `crypto.scrypt` using Better Auth's exact parameters (`N=16384, r=16, p=1`, 64-byte key, stored as `<hex_hash>:<hex_salt>`)
- **Files modified:** `scripts/seed-admin.ts`
- **Verification:** Admin login succeeded after fix
- **Committed in:** `6219036`

**2. [Rule 2 - Missing Critical] Better Auth admin plugin requires banned/banReason/banExpires schema fields**
- **Found during:** Task 1 (server startup — Prisma schema validation error)
- **Issue:** Better Auth admin plugin expects `banned Boolean?`, `banReason String?`, and `banExpires DateTime?` on the User model. These were not in the initial schema, causing runtime errors.
- **Fix:** Added the three fields to the User model in `prisma/schema.prisma`, created and applied a new migration
- **Files modified:** `prisma/schema.prisma`, `prisma/migrations/`
- **Verification:** Server started cleanly; admin user creation and login both succeeded
- **Committed in:** `cf548e7`

---

**Total deviations:** 2 auto-fixed (1 bug, 1 missing critical)
**Impact on plan:** Both fixes were required for the seed script to produce a usable admin account. No scope creep.

## Issues Encountered

- Better Auth's internal password format is undocumented in the main README; the scrypt parameters had to be reverse-engineered from Better Auth source code to ensure the seeded hash is verifiable by the runtime.

## User Setup Required

None — seed script handles first-boot admin creation. Run `pnpm dlx tsx scripts/seed-admin.ts` once, then change the password after first login.

## Next Phase Readiness

- Phase 1 foundation is fully verified and complete. All AUTH and DEPOT requirements satisfied.
- Phase 2 (Stock Data Cache) can begin immediately.
- Concern carried forward: verify yfinance against target exchanges (Xetra, Euronext, TSX) from VPS IP before committing — see STATE.md blockers.

---
*Phase: 01-foundation*
*Completed: 2026-02-22*
