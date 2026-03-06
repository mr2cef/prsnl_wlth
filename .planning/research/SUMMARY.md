# Project Research Summary

**Project:** Depot Manager — v2.2 Housekeeping & Admin
**Domain:** Self-hosted stock portfolio tracker — admin user management, style documentation, bug fixes
**Researched:** 2026-03-06
**Confidence:** HIGH

## Executive Summary

v2.2 is a housekeeping milestone for a mature, well-structured Next.js / Better Auth / Prisma / SQLite application. Research confirms that all required functionality is already present in the installed stack — specifically, the Better Auth admin plugin (v1.4.18) exposes `listUsers`, `removeUser`, and `setUserPassword` operations that directly satisfy every user management requirement. Zero new packages are needed. The work is a targeted expansion of an already-scaffolded `/admin/users` route combined with three isolated bug fixes and one documentation deliverable.

The recommended approach is to build in three independent tracks: (A) complete the admin user management page, (B) fix the three open bugs, and (C) write the style guide. Track A delivers the headline feature and should go first. Track B fixes regressions visible to all existing users and should follow immediately. Track C documents the codebase in its final corrected state — written last so the guide reflects reality, not the buggy baseline. All tracks can be structured as separate phases with no cross-track dependencies.

The primary risks are implementation gotchas rather than architectural unknowns. The most dangerous: omitting `headers: await headers()` from any `auth.api.*` server action call (causes a silent runtime 401 with no helpful error), allowing admin self-deletion (makes the app unrecoverable without direct DB access), using a pure client component for the user list (causes a stale list after mutations), and fixing the watchlist name bug at the UI layer only rather than at the API response level (creates a race condition that reverts the name to null on re-render). All four risks have clear, verified prevention strategies derived from direct codebase inspection.

---

## Key Findings

### Recommended Stack

The existing stack handles all v2.2 requirements without modification. No new `npm install` is required. Better Auth's admin plugin — already installed, configured, and partially in use via `adminCreateUser()` — exposes the full CRUD surface needed: `auth.api.listUsers()`, `auth.api.removeUser()`, `auth.api.setUserPassword()`. All are callable from server actions using the established `headers: await headers()` pattern already used by `adminCreateUser()`.

Style documentation is a Markdown file, not a tooled component library. Storybook and similar tools are explicitly out of scope: they add ~200 MB of devDependencies, require non-trivial Tailwind 4 configuration, and provide zero benefit for a single-developer closed-group app where the styling issues are bugs, not a missing design system.

**Core technologies (unchanged from v2.1):**
- **better-auth@1.4.18 admin plugin** — `listUsers`, `removeUser`, `setUserPassword` all verified present in installed package (`node_modules/better-auth/dist/plugins/admin/routes.mjs`)
- **Prisma 7.4.1 + SQLite** — no schema changes needed; all user relations already have `onDelete: Cascade`
- **Next.js server actions** — established pattern in `src/lib/actions/admin.ts`; all admin mutations continue this pattern
- **shadcn/ui (Table, Dialog, AlertDialog, Button)** — sufficient for user list UI; already used throughout the app
- **react-hook-form v7 + zod v4** — existing form validation pattern for password change form

### Expected Features

All features in scope for v2.2 are LOW complexity. No feature requires a new architectural component. The blocking dependency chain is: user list must exist before delete and set-password actions can be used (both require a `userId` from the list).

**Must have (table stakes):**
- List all users (name, email, role badge, created date) — prerequisite for all other admin actions
- Delete user with AlertDialog confirmation and self-deletion guard — admin managing a closed group expects this
- Change/reset user password inline — critical for unlocking locked-out users with no email service
- Fix watchlist name column empty — existing users see "—" for stock names; high-visibility regression
- Fix DCF sensitivity table column desync — highlighted cell moves to wrong row/column on rapid input change
- Unify `tabular-nums` on all financial display components — inconsistent number alignment across the app
- DB migration steps in README — fresh-clone setup currently fails without them
- Style guide (`.planning/STYLE-GUIDE.md`) — captures conventions after bug fixes are merged; prevents future drift

**Should have (polish, sequence after table stakes):**
- User metadata display (role badge, created date) in list — already returned by `listUsers`; trivial to add
- Inline change-password dialog per user row — reduces context-switching for the admin

**Defer (v2.x or later):**
- Email-based password reset — no email infrastructure; out of scope for trusted-group use case
- Invite link / token flow — proportionate only if onboarding friction becomes a real problem
- Role management UI (promote to admin) — dangerous misclick risk in a small closed app; deliberate DB action is safer
- Admin activity log — no compliance requirement exists

### Architecture Approach

v2.2 makes targeted changes to two existing files (`src/lib/actions/admin.ts`, `src/app/admin/users/page.tsx`) and applies a `tabular-nums` audit across multiple financial display components. No new API routes, no schema changes, no new components outside the admin page. The critical architecture decision for the admin page: the user list must use a server component wrapper for data fetching — keeping the page as a pure `"use client"` component with `useEffect` fetching is the identified pitfall (user list goes stale after mutations, requires full page reload to reflect deletes).

**Components and files touched:**
1. `src/lib/actions/admin.ts` — add `adminListUsers()`, `adminDeleteUser()`, `adminSetPassword()` following the existing 4-step guard-then-act pattern
2. `src/app/admin/users/page.tsx` — expand from create-only form to full management page; server component wrapper fetches list, client sub-components handle interactive dialogs
3. `src/app/api/watchlist/entries/route.ts` — fix `stock.upsert` to persist name from the search result passed in the POST body, not just the empty newly-created `Stock` row
4. `src/components/dcf-calculator.tsx` — refactor `sensitivityMatrix` useMemo to return `{ matrix, discountRates, growthRates }` as one consistent structure; remove the two standalone `generateAxis` render-time calls
5. Multiple financial display components — apply `tabular-nums` consistently via a full audit pass (not piecemeal)
6. `.planning/STYLE-GUIDE.md` (new file) — authoritative styling conventions reference

### Critical Pitfalls

1. **Admin self-deletion** — If the delete server action does not check `session.user.id === targetUserId`, the sole admin can delete their own account, making the app unrecoverable without direct DB access. Prevention: server action guard + disable delete button on own row in the UI. Recovery requires `sqlite3 dev.db "UPDATE user SET role='admin'..."`.

2. **Missing `headers: await headers()` on auth.api calls** — All `auth.api.*` methods in server actions require `headers` for session validation. Omitting it compiles without error but fails at runtime with a generic "Unauthorized" message. Prevention: treat headers as non-negotiable in every `auth.api.*` call; add a comment at the top of `actions/admin.ts`.

3. **User list stale after mutations (client component trap)** — If the admin page stays a pure `"use client"` component with `useEffect` fetching, `revalidatePath` in the server action does not trigger a re-fetch in the client component's local state. Prevention: server component shell fetches the user list; `revalidatePath` after any mutation triggers an automatic re-render of the server component and refreshes the list.

4. **Watchlist name bug fixed at UI layer only** — A client-side optimistic name display creates a race condition: the name reverts to `null` on the next server re-render because the DB still holds `null`. Prevention: fix in `POST /api/watchlist/entries` — the client already has the stock name from the search result; pass it in the request body and persist it via `stock.upsert`.

5. **DCF `generateAxis` called twice producing desync** — Two standalone `generateAxis` calls at render time can produce header axes that briefly disagree with the sensitivity matrix on rapid input changes. Prevention: return `{ matrix, discountRates, growthRates }` from a single `sensitivityMatrix` useMemo; remove the standalone calls.

---

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Admin User Management

**Rationale:** The headline deliverable of v2.2. The admin route scaffolding already exists (`/admin/users/page.tsx`, `admin/layout.tsx`, `adminCreateUser()` server action). This phase completes it. Self-contained, highest user value, sequenced first.
**Delivers:** Full `/admin/users` page — user list with role badges and created dates, per-row delete with AlertDialog confirmation, per-row password change dialog, integrated with existing create-user form. All driven by three new server actions.
**Addresses:** List all users, delete user (self-deletion guard, cascade verification), change/reset password.
**Avoids:** Admin self-deletion pitfall (server action guard + UI disable on own row), missing headers pitfall (template from existing `adminCreateUser()`), stale user list pitfall (server component wrapper for list fetch).
**Research flag:** NOT needed — Better Auth admin plugin API fully verified in installed package source. `adminCreateUser()` provides the exact implementation template. shadcn/ui Table + AlertDialog + Dialog are standard, already used in the app.

### Phase 2: Bug Fixes — Data and Display

**Rationale:** These fixes affect all existing users now. Sequenced after admin (which is the milestone's primary deliverable) but before the style guide (which should document correct behavior, not the buggy state). Three independent, isolated fixes.
**Delivers:** Correct stock names in watchlist immediately after adding (no page reload required). Stable DCF sensitivity table with correct highlighted cell on every input change. Consistent `tabular-nums` across all financial display components (full audit pass, not piecemeal).
**Addresses:** Watchlist name column empty bug, DCF sensitivity table desync bug, number font unification.
**Avoids:** Client-only watchlist name fix (race condition — fix at API response level). Standalone `generateAxis` desync (unify into single `useMemo`). Partial `tabular-nums` patch leaving gaps (full audit pass required).
**Research flag:** NOT needed for DCF and tabular-nums — root causes pinpointed to specific files and lines in PITFALLS.md. Watchlist fix carries MEDIUM confidence on exact root cause — one code-inspection step during execution is sufficient to confirm before patching.

### Phase 3: Style Documentation and Developer Docs

**Rationale:** Written last so it reflects the final v2.2 codebase state after all bug fixes are merged. A style guide written before the `tabular-nums` fix documents wrong conventions. No code risk. Includes the trivial README migration steps.
**Delivers:** `.planning/STYLE-GUIDE.md` with canonical component file references for every pattern (not abstract prose), dark-mode color conventions, typography rules, `format.ts` usage rules, component layout patterns. README updated with DB migration setup steps.
**Addresses:** Style documentation deliverable, DB migration docs requirement.
**Avoids:** Style guide staleness pitfall — every pattern must include a concrete file path reference and rationale; the guide should be written after Phase 2 bugs are fixed so it captures the correct final state.
**Research flag:** NOT needed — this is a documentation phase. The conventions are established in the codebase. FEATURES.md provides the exact convention inventory to document (color semantics, typography scale, formatter rules, component patterns, layout conventions).

### Phase Ordering Rationale

- Admin (Phase 1) first: headline milestone feature; self-contained; scaffolding already in place; no dependency on bug fixes.
- Bug fixes (Phase 2) second: existing users are affected now; style guide must document the corrected state, so bugs must be fixed first.
- Documentation (Phase 3) last: style guide accuracy depends on the final codebase state after Phase 2.
- All three phases are independent from an implementation perspective — if needed, Phase 2 and Phase 3 could run in a different order or in parallel, but the above sequence is strongly recommended for documentation accuracy.

### Research Flags

Phases likely needing deeper research during planning:
- None. All three phases have well-understood patterns with verified API surfaces and pinpointed root causes. Phase-level research (`/gsd:research-phase`) is not warranted for any v2.2 phase.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Admin User Management):** Better Auth admin plugin API fully verified in installed package. `adminCreateUser()` is the template. shadcn/ui components needed are already used in the app.
- **Phase 2 (Bug Fixes):** Root causes identified to specific files and lines (PITFALLS.md cites `dcf-calculator.tsx` lines 214-215, 258-259; `watchlist entries route.ts` `stock.upsert` pattern; specific missing components for `tabular-nums`).
- **Phase 3 (Documentation):** No code. Convention inventory already fully documented in FEATURES.md architecture section.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Zero new packages. All capabilities verified in installed `better-auth@1.4.18` package source (`routes.mjs`) and official docs. |
| Features | HIGH | Codebase inspection confirms exactly what exists and what is missing. Feature set is small, well-scoped, and fully enumerated. |
| Architecture | HIGH | Direct file inspection throughout. Cascade behavior verified in `schema.prisma`. Server/client split pattern derived from existing app pages. No speculative architecture. |
| Pitfalls | HIGH | All critical pitfalls verified via codebase inspection with specific files and lines cited. Two bugs carry MEDIUM confidence on exact root cause line — resolved by one inspection step at execution time. |

**Overall confidence:** HIGH

### Gaps to Address

- **Watchlist name bug exact fix location:** PITFALLS.md gives the likely root cause — empty `Stock` row created by `upsert` in `POST /api/watchlist/entries`, name not passed from frontend search result to API body. The exact field name and upsert parameters need one code-inspection step during execution before patching. Not a planning gap.

- **DCF bug exact line numbers:** PITFALLS.md cites `dcf-calculator.tsx` lines 214-215 (useMemo) and 258-259 (standalone `generateAxis` calls). These line numbers should be verified at execution time in case prior phases shifted them.

- **`tabular-nums` audit scope:** `grep -rn "tabular-nums" src/` returns 42 hits as of 2026-03-06. Missing instances identified: `bulk-transaction-form.tsx`, `depot-holdings-section.tsx`, `watchlist-client.tsx`, `add-transaction-dialog.tsx`. Re-run the grep at execution time to catch any additional gaps introduced by Phase 1 or 2 work.

---

## Sources

### Primary (HIGH confidence)
- `src/lib/auth.ts` — admin plugin configured, `disableSignUp: true`, `defaultRole: "user"`
- `src/lib/auth-client.ts` — `adminClient()` plugin registered, `authClient.admin.*` available client-side
- `src/lib/actions/admin.ts` — `adminCreateUser()` as implementation template; role guard + headers pattern
- `src/app/admin/layout.tsx` — server-side role guard, redirect behavior confirmed
- `src/app/admin/users/page.tsx` — current `"use client"` create-only form state
- `prisma/schema.prisma` — `onDelete: Cascade` on all user relations confirmed; no schema changes needed
- `node_modules/better-auth/dist/plugins/admin/routes.mjs` — `"delete"`, `"set-password"`, `"list"`, `"create"` routes verified in installed package (better-auth@1.4.18)
- `src/app/api/watchlist/entries/route.ts` — `stock.upsert` creates empty Stock row; name not passed from search result
- `src/components/dcf-calculator.tsx` — dual `generateAxis` calls at lines 258-259 vs. useMemo at lines 214-215
- `src/app/globals.css` — CSS custom properties, dark mode OKLCH color space, conventions
- [better-auth.com/docs/plugins/admin](https://better-auth.com/docs/plugins/admin) — `listUsers`, `removeUser`, `setUserPassword` API confirmed

### Secondary (MEDIUM confidence)
- `.planning/todos/pending/` — 4 open bug descriptions (symptom descriptions; root causes inferred from codebase inspection)
- `grep -rn "tabular-nums" src/` — 42 hits; missing components identified by inspection

### Tertiary (LOW confidence)
- None — no findings in this milestone depend on low-confidence sources.

---

*Research completed: 2026-03-06*
*Ready for roadmap: yes*
