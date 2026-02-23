---
phase: 03-transactions-p-l
plan: "02"
subsystem: api
tags: [nextjs, prisma, zod, radix-ui, shadcn, transactions, decimal-serialization]

# Dependency graph
requires:
  - phase: 02-stock-data-cache
    provides: Stock FK upsert pattern and Decimal serialization pattern established in Phase 2
  - phase: 01-foundation
    provides: auth.api.getSession, prisma client, route handler patterns
provides:
  - GET /api/depots/[id]/transactions — authenticated read of transaction history ordered by date ASC
  - POST /api/depots/[id]/transactions — authenticated write of new transactions with Stock FK upsert
  - src/components/ui/table.tsx — shadcn/ui Table component for Phase 3 UI
  - src/components/ui/select.tsx — shadcn/ui Select component (Radix UI) for Phase 3 UI
affects: [03-03-add-transaction-form, 03-04-holdings-view, 03-05-p-and-l]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - canRead/canWrite authorization helpers for depot access control
    - serializeRow function for Decimal+BigInt field serialization in JSON responses
    - Zod v4 .transform() for string uppercasing (toUpperCase() dropped from ZodString in v4)
    - Stock FK upsert before Transaction create to prevent FK constraint violation

key-files:
  created:
    - src/app/api/depots/[id]/transactions/route.ts
    - src/components/ui/table.tsx
    - src/components/ui/select.tsx
  modified: []

key-decisions:
  - "canRead = owner | isPublic | any share; canWrite = owner | write-share only (consistent with depot visibility pattern)"
  - "fxRate hardcoded to 1 in Phase 3 — not exposed in API or form; field exists in schema for future multi-currency support"
  - "shadcn/ui table and select components created manually (pnpm unavailable in shell) following existing project pattern from switch.tsx and dropdown-menu.tsx"
  - "Zod v4 transform pattern: .transform(s => s.toUpperCase()) for ticker and currency (.toUpperCase() method dropped from ZodString in Zod v4)"

patterns-established:
  - "canRead/canWrite helpers: reusable authorization pattern for depot-scoped endpoints"
  - "serializeRow: Prisma.Decimal + BigInt → string conversion for all transaction API responses"
  - "Stock FK upsert guard: always upsert stock before transaction create to prevent FK violations"

requirements-completed: [TXN-01, TXN-03]

# Metrics
duration: 7min
completed: 2026-02-23
---

# Phase 3 Plan 02: Transaction API Routes Summary

**GET+POST /api/depots/[id]/transactions with Zod validation, Stock FK upsert guard, and Decimal serialization; plus shadcn/ui Table and Select components for Phase 3 UI**

## Performance

- **Duration:** ~7 min
- **Started:** 2026-02-23T21:06:54Z
- **Completed:** 2026-02-23T21:14:00Z
- **Tasks:** 2
- **Files modified:** 3 created

## Accomplishments
- GET /api/depots/[id]/transactions returns 200 with transactions ordered by date ASC; enforces canRead (owner | isPublic | any share) authorization
- POST /api/depots/[id]/transactions validates all fields via Zod, upserts Stock FK before create, returns 201 with Decimal fields as strings; enforces canWrite (owner | write-share)
- Both endpoints return 401 for unauthenticated requests and 404 for non-member access (privacy-correct 404 pattern)
- shadcn/ui Table and Select components available for add-transaction form and holdings/history tables in subsequent plans

## Task Commits

Each task was committed atomically:

1. **Task 1: Install shadcn/ui table and select components** - `c883fe0` (chore)
2. **Task 2: Create transaction API route (GET list + POST create)** - `9f01fc4` (feat)

## Files Created/Modified
- `src/app/api/depots/[id]/transactions/route.ts` - GET (list) + POST (create) transaction endpoints with auth, validation, Stock FK upsert, Decimal serialization
- `src/components/ui/table.tsx` - Pure HTML Table components (Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption, TableFooter)
- `src/components/ui/select.tsx` - Radix UI Select wrapper (Select, SelectTrigger, SelectContent, SelectItem, SelectValue, SelectGroup, SelectLabel, SelectSeparator, SelectScrollUpButton, SelectScrollDownButton)

## Decisions Made
- fxRate hardcoded to 1 — not accepted from request body. The schema field exists for future multi-currency support but Phase 3 doesn't implement FX conversion.
- canRead/canWrite as standalone async helpers (not inline) — matches the project's preference for explicit query helpers over complex inline Prisma queries.
- shadcn/ui components created manually because `pnpm` is not available in the shell environment; the project uses shadcn/ui's new-york style pattern and the radix-ui umbrella package, which was already installed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] shadcn CLI requires pnpm to install dependencies**
- **Found during:** Task 1 (Install shadcn/ui table and select components)
- **Issue:** `npx shadcn@latest add table select` calls `pnpm add radix-ui` internally and fails with ENOENT when pnpm is not available
- **Fix:** Created both components manually following the existing project pattern (switch.tsx, dropdown-menu.tsx). Table uses pure HTML elements; Select uses `radix-ui` umbrella package (already installed) with the same import style as other components
- **Files modified:** src/components/ui/table.tsx, src/components/ui/select.tsx
- **Verification:** TypeScript compilation passes; both files exist with correct exports
- **Committed in:** c883fe0 (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking — pnpm unavailable in shell)
**Impact on plan:** Manual creation produces identical API surface to shadcn CLI output. No scope creep.

## Issues Encountered
- pnpm not available in shell environment — shadcn CLI depends on it for dependency installation. Resolved by manual component creation (established precedent from Phase 01-06 where Switch was created manually).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Transaction API endpoints complete and TypeScript-clean — ready for 03-03 (add-transaction form UI)
- Table and Select shadcn/ui components available for all Phase 3 UI plans
- canRead/canWrite helpers provide reusable authorization pattern for any future depot-scoped endpoints

---
*Phase: 03-transactions-p-l*
*Completed: 2026-02-23*
