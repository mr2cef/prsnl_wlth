# Architecture Research

**Domain:** Depot Manager v2.2 Housekeeping & Admin — admin user management, style documentation, bug fixes
**Researched:** 2026-03-06
**Confidence:** HIGH — based on direct codebase inspection and Better Auth official documentation

---

## Existing Architecture Baseline

v2.2 builds on the fully-established v2.1 architecture. No schema changes are expected. No new external service integrations are needed. All work is either:

1. **Completing the admin route skeleton** already scaffolded in v2.1 (add delete/password features)
2. **Documentation** (style guide — a new `.md` file, not code)
3. **Bug fixes** (targeted changes to specific components)

### System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Next.js App Router                           │
├───────────────────┬──────────────────────────┬──────────────────────┤
│  /admin/users     │  /(app)/...              │  API Routes          │
│  [NEW FEATURES]   │  [existing app routes]   │  [no changes]        │
│                   │                          │                      │
│  layout.tsx       │  dashboard, depots,      │  All existing        │
│  (server guard)   │  watchlist, stocks,      │  /api/... routes     │
│  ✓ already exists │  dividends               │  unchanged           │
│                   │                          │                      │
│  page.tsx         │                          │                      │
│  (create user)    │                          │                      │
│  ✓ already exists │                          │                      │
├───────────────────┴──────────────────────────┴──────────────────────┤
│                       Server Actions (src/lib/actions/)              │
│                                                                       │
│  admin.ts  ← adminCreateUser() ✓ exists                             │
│             adminDeleteUser()  ← NEW                                 │
│             adminSetPassword() ← NEW                                 │
│             adminListUsers()   ← NEW                                 │
├─────────────────────────────────────────────────────────────────────┤
│                  Better Auth Admin Plugin (better-auth/plugins)       │
│                                                                       │
│  auth.api.createUser()      ✓ used by adminCreateUser()             │
│  auth.api.removeUser()      ← will be used by adminDeleteUser()     │
│  auth.api.setUserPassword() ← will be used by adminSetPassword()    │
│  auth.api.listUsers()       ← will be used by adminListUsers()      │
│  auth.api.getSession()      ✓ used by admin layout guard            │
├─────────────────────────────────────────────────────────────────────┤
│                         Data Layer (Prisma + SQLite)                  │
│                                                                       │
│  User model — role field (admin|user) — managed by Better Auth      │
│  Session, Account — cascade-deleted on user removal                  │
│  All application data (Depot, Transaction, etc.) — onDelete:Cascade │
│                                                                       │
│  No schema changes needed for v2.2                                   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## New Feature Integration Analysis

### Feature 1: Admin User Management (Create/Delete/Password)

**Current state of the admin route:**

The `/admin` route was scaffolded in a prior phase. The following already exists and must NOT be broken:

| File | Status | What it does |
|------|--------|-------------|
| `src/app/admin/layout.tsx` | EXISTS | Server-side role guard: redirects to `/login` if no session, `/dashboard` if not admin |
| `src/app/admin/users/page.tsx` | EXISTS | Client component with create-user form calling `adminCreateUser()` |
| `src/lib/actions/admin.ts` | EXISTS | `adminCreateUser()` server action using `auth.api.createUser()` |
| `src/lib/auth.ts` | EXISTS | `admin` plugin configured with `defaultRole: "user"` |
| `src/lib/auth-client.ts` | EXISTS | `adminClient()` plugin registered on client |

**What v2.2 adds:**

The current `/admin/users/page.tsx` is a minimal create-user form. It needs to become a full user management page showing all users and supporting delete + password change/reset.

**Architecture decision: Single page vs separate pages**

Keep everything in a single `/admin/users/page.tsx`. The user list, create form, delete action, and set-password form all belong together. Navigation to a per-user detail page would add unnecessary routing complexity for a small admin tool. Render the user list and actions inline.

**Server actions to add in `src/lib/actions/admin.ts`:**

```typescript
// List all users — server action returning serializable data
export async function adminListUsers(): Promise<UserSummary[]>

// Delete a user — accepts userId, cascades via Prisma onDelete:Cascade
export async function adminDeleteUser(userId: string): Promise<void>

// Set a user's password (admin override — no current password required)
export async function adminSetPassword(userId: string, newPassword: string): Promise<void>
```

**Better Auth API methods used:**

| Action | Better Auth API | Notes |
|--------|----------------|-------|
| List users | `auth.api.listUsers({ query: { limit: 100 } })` | Returns `{ users, total }`. Small user base — no pagination needed initially |
| Delete user | `auth.api.removeUser({ body: { userId } })` | Hard deletes. Cascade in Prisma schema handles all app data |
| Set password | `auth.api.setUserPassword({ body: { userId, newPassword } })` | Server-side only per Better Auth docs. Admin can set without knowing old password |

All three methods require `headers: await headers()` for the session cookie — same pattern as `adminCreateUser()`.

**Guard pattern — all actions follow the same shape:**

```typescript
"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function adminDeleteUser(userId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  if (session.user.role !== "admin") throw new Error("Admin access required");

  // Prevent admin from deleting themselves
  if (session.user.id === userId) throw new Error("Cannot delete your own account");

  await auth.api.removeUser({ body: { userId }, headers: await headers() });
  revalidatePath("/admin/users");
}
```

**UI structure of the updated `/admin/users/page.tsx`:**

```
AdminUsersPage (client component)
├── UserList section
│   ├── useEffect → calls adminListUsers() on mount + after mutations
│   └── Table rows per user:
│       ├── Name, Email, Role badge, Created date
│       ├── "Set Password" button → inline form or dialog
│       └── "Delete" button → confirmation before calling adminDeleteUser()
│
└── CreateUser section (existing form — no changes needed)
    ├── Name, Email, Temporary Password inputs
    └── Submit → adminCreateUser() → refreshes user list
```

**Data flow — user list:**

```
AdminUsersPage (client, on mount)
    ↓
adminListUsers() server action
    ↓
auth.api.listUsers({ query: { limit: 100 }, headers: await headers() })
    ↓
Better Auth queries user table
    ↓
Returns UserSummary[] (id, name, email, role, createdAt — serialized strings)
    ↓
useState(users) → rendered in table
```

**Data flow — delete user:**

```
Admin clicks "Delete" → confirmation dialog
    ↓
adminDeleteUser(userId) server action
    ↓
auth.api.removeUser({ body: { userId }, headers })
    ↓
Better Auth deletes user row → Prisma onDelete:Cascade removes:
  Session, Account (Better Auth tables)
  Depot, WatchlistEntry, Tag, DcfOverride, DepotShare (app tables)
    ↓
revalidatePath("/admin/users") → refreshes list
```

**Data flow — set password:**

```
Admin enters new password for a user
    ↓
adminSetPassword(userId, newPassword) server action
    ↓
auth.api.setUserPassword({ body: { userId, newPassword }, headers })
    ↓
Better Auth hashes and stores new password in Account table
    ↓
Existing sessions remain valid (Better Auth default behavior)
    ↓
Success feedback displayed inline
```

**New files:**

None. All changes are inside existing files.

**Modified files:**

| File | Change |
|------|--------|
| `src/lib/actions/admin.ts` | Add `adminListUsers()`, `adminDeleteUser()`, `adminSetPassword()` |
| `src/app/admin/users/page.tsx` | Expand from create-only form to full management page (user table + actions) |

**No schema changes. No new API routes. No new components outside the admin page.**

---

### Feature 2: Style Documentation

**What it is:** A developer-facing document capturing the app's Tailwind/shadcn/ui conventions as they exist in v2.1 code, so future phases have a reference and don't diverge.

**Where it lives:** `.planning/research/UI-DESIGN.md` already exists (created in a prior research cycle). The style guide should either update that file or live as a separate `STYLE-GUIDE.md` in `.planning/`. It is **not** a code file — it is a Markdown document.

**Structure of the style documentation:**

```
STYLE-GUIDE.md (or extend UI-DESIGN.md)
├── Color System
│   ├── CSS custom properties from globals.css (--background, --foreground, etc.)
│   ├── Dark mode default (class="dark" on <html>)
│   └── Semantic usage: when to use muted-foreground vs foreground, etc.
│
├── Typography
│   ├── Font families: Geist Sans (body), Geist Mono (code/numbers)
│   ├── tabular-nums rule: ALL financial figures use font-variant-numeric: tabular-nums
│   ├── Number size conventions: text-2xl for KPI card values
│   └── muted-foreground for secondary labels
│
├── Number Display Conventions
│   ├── formatCurrency() — monetary values with currency symbol
│   ├── formatPercent() — percentage with sign (green/red coloring)
│   ├── formatKpi() — nullable financial KPIs (returns "N/A" for null)
│   └── Compact notation (k/M) rules: axis labels only, not table cells
│
├── Component Patterns
│   ├── Card layout: CardHeader/CardTitle/CardDescription/CardContent
│   ├── Destructive actions: destructive/10 bg + destructive/20 border
│   ├── Success feedback: green-500/10 bg + green-500/20 border
│   ├── Loading states: disabled={isLoading} + skeleton pattern
│   └── Positive/negative coloring: text-green-500 / text-red-500
│
├── Layout Conventions
│   ├── Mobile-first, 375px minimum
│   ├── p-6 for page padding
│   ├── Responsive hiding: hidden sm:flex, hidden md:block
│   └── Navigation: hamburger-only mobile, sidebar desktop
│
└── Active State / Navigation
    ├── border-l-2 border-primary on active nav items
    └── bg-accent/30 pl-[10px] active background
```

**Implementation:** The style doc is written as a Markdown file. It is **not** a phase — it is research output. The executor writes it as part of the documentation phase.

**Modified files:**

| File | Change |
|------|--------|
| `.planning/STYLE-GUIDE.md` (new) | Authoritatively documents all styling conventions |

---

### Feature 3: Bug Fixes

Three bugs are in the pending todos. Each is a targeted, isolated fix with no architectural implications.

#### Bug 1: DCF Table Adding Extra Columns

**File:** `src/app/(app)/dcf/page.tsx` (possibly also `src/components/dcf-calculator.tsx`)

**Root cause pattern:** The column definition array is being mutated or appended to instead of replaced when state changes. Likely a `useMemo` with missing or stale dependency, or a `setState(prev => [...prev, newColumn])` in a `useEffect` that fires on every change.

**Fix pattern:** Ensure column definitions are derived fresh from current state, not accumulated. No props change, no schema change, no data flow change.

**Scope:** Single component fix, purely presentational.

#### Bug 2: Watchlist Name Column Empty

**File:** `src/components/watchlist-client.tsx` or `watchlist-table.tsx`

**Root cause pattern:** Field name mismatch. The Yahoo Finance `quote` response uses `shortName` or `longName`. The Prisma `Stock` model has `name String?`. The watchlist query may not be joining the `Stock` relation, or the component accesses `entry.stock.companyName` (doesn't exist) instead of `entry.stock.name`.

**Fix pattern:** Verify the Prisma query includes `include: { stock: true }` and the component references `entry.stock?.name`. One-line field reference fix.

**Scope:** Single component, possibly single query. No schema change.

#### Bug 3: Unify Number Font Styles

**File:** Multiple components across the app.

**Root cause pattern:** Some components use `font-mono` for numbers, others use `tabular-nums`, others have no special class. The `tabular-nums` convention was established in v2.0 but not applied retroactively to all components.

**Fix pattern:** Audit all financial number displays. Apply `tabular-nums` consistently (Tailwind class `font-variant-numeric: tabular-nums` via `tabular-nums` utility). This is the same mechanical sweep as the thousand-separator work in v2.1 — identify components, apply class, verify visually.

**Scope:** Audit + class application across financial display components. No logic change.

---

## Component Boundaries Summary: New vs Modified

### New Files

| File | Type | Purpose |
|------|------|---------|
| `.planning/STYLE-GUIDE.md` | Documentation | Authoritative style conventions reference |

### Modified Files

| File | Change |
|------|--------|
| `src/lib/actions/admin.ts` | Add `adminListUsers()`, `adminDeleteUser()`, `adminSetPassword()` server actions |
| `src/app/admin/users/page.tsx` | Expand to full user management page with list, delete, set-password |
| `src/app/(app)/dcf/page.tsx` or `src/components/dcf-calculator.tsx` | Fix column accumulation bug |
| `src/components/watchlist-client.tsx` or watchlist query | Fix name field reference |
| Multiple financial display components | Apply consistent `tabular-nums` + font conventions |

### No New API Routes, No Schema Changes

Better Auth admin plugin operations (`removeUser`, `setUserPassword`, `listUsers`) are called directly from server actions using `auth.api.*` — no API routes needed.

---

## Data Flow Patterns

### Pattern 1: Admin Server Action (Standard Shape)

All admin actions follow the same 4-step guard-then-act pattern:

```
Client component (admin page)
    ↓  calls server action with args
Server action (src/lib/actions/admin.ts)
    ↓  auth.api.getSession({ headers }) — verify session exists
    ↓  check session.user.role === "admin" — verify admin role
    ↓  auth.api.[operation]({ body: { ... }, headers }) — perform operation
    ↓  revalidatePath("/admin/users") — invalidate cached page data
    ↑  return { success: true } or throw Error
Client component
    ↑  catches error, shows inline error/success feedback
    ↑  re-fetches user list on success
```

### Pattern 2: User List as Server Action (not API route)

The user list is loaded via a server action call, not an API route fetch. This matches the existing server action pattern in the codebase and avoids adding an API route for admin-only data:

```
AdminUsersPage mounts (client component)
    ↓  useEffect: adminListUsers()
    ↓  server action calls auth.api.listUsers()
    ↓  Better Auth queries user table, returns typed user array
    ↓  server action serializes: id, name, email, role, createdAt (ISO string)
    ↑  useState(users) populated
    ↑  Table rendered with per-user action buttons
```

After any mutation (create/delete/set-password):

```
Mutation server action completes
    ↓  revalidatePath("/admin/users") — clears RSC cache
Client component
    ↓  calls adminListUsers() again to refresh local state
    ↑  Table re-renders with updated data
```

### Pattern 3: Cascade Delete (User Removal)

```
adminDeleteUser(userId)
    ↓
auth.api.removeUser({ body: { userId } })
    ↓
Better Auth: DELETE FROM user WHERE id = userId
    ↓  (Prisma onDelete: Cascade fires for all relations)
    ├── Session rows deleted (user logged out everywhere)
    ├── Account rows deleted (credentials removed)
    ├── Depot rows deleted → cascades to Transaction, DepotSnapshot, DepotShare
    ├── WatchlistEntry rows deleted → cascades to WatchlistTag
    ├── Tag rows deleted → cascades to WatchlistTag
    └── DcfOverride rows deleted
```

No manual cleanup needed — the existing Prisma schema cascade configuration handles all application data.

---

## Build Order (Dependency Graph)

v2.2 has three independent tracks that can be built in any order:

```
Track A — Admin page completion (most visible, most user value):
  Step 1: Add adminListUsers() to src/lib/actions/admin.ts
          Verify: calling action returns user array with correct fields
  Step 2: Add adminDeleteUser() to src/lib/actions/admin.ts
          Verify: deletes user, cascades correctly, self-delete blocked
  Step 3: Add adminSetPassword() to src/lib/actions/admin.ts
          Verify: sets password, existing sessions unaffected
  Step 4: Rewrite src/app/admin/users/page.tsx to full management UI
          Verify: list shows, delete with confirmation works, password change works

Track B — Bug fixes (highest impact for existing users):
  Step 5: Fix watchlist name column (easiest, highest visibility)
          Verify: watchlist shows company names correctly
  Step 6: Fix DCF table column accumulation
          Verify: changing discount rate replaces columns, doesn't append
  Step 7: Unify number font styles (mechanical sweep)
          Verify: all financial figures use tabular-nums, consistent weight

Track C — Style documentation (no code risk):
  Step 8: Write .planning/STYLE-GUIDE.md
          No verification needed — review for completeness
```

**Recommended order:** A → B → C. Admin page delivers the milestone's headline feature. Bugs should be fixed early so they don't creep into subsequent work. Style doc can be written last (it documents what's already there).

---

## Anti-Patterns to Avoid

### Anti-Pattern 1: Using adminClient for Server-Side Admin Operations

**What people do:** Import `authClient` from `auth-client.ts` in server actions to call admin operations like `authClient.admin.removeUser()`.

**Why it's wrong:** `authClient` is the browser client — it makes HTTP requests to `/api/auth/...` endpoints. In server actions, you call `auth.api.*` directly (the server instance). Using the client from a server action makes an unnecessary HTTP round-trip to itself.

**Do this instead:** In server actions, always use `auth.api.removeUser(...)` from `@/lib/auth` (the server-side auth instance). Reserve `authClient` for client components.

### Anti-Pattern 2: Fetching User List via a New API Route

**What people do:** Create a new `GET /api/admin/users` API route to return the user list, then `fetch()` it in the admin page.

**Why it's wrong:** The existing pattern for admin operations uses server actions. Adding an API route introduces an additional auth check surface and is inconsistent with the existing `adminCreateUser()` server action pattern.

**Do this instead:** Use a server action `adminListUsers()` that calls `auth.api.listUsers()`. The admin page calls this via `useEffect` just like it calls `adminCreateUser()`. No API route needed.

### Anti-Pattern 3: Allowing Admin to Delete Their Own Account

**What people do:** Call `adminDeleteUser(session.user.id)` without checking if the target is the current session user.

**Why it's wrong:** If the only admin deletes themselves, no admin exists to create new users or manage the app. The system becomes unrecoverable without direct DB access.

**Do this instead:** In `adminDeleteUser()`, check `if (session.user.id === userId) throw new Error("Cannot delete your own account")`. Also disable the delete button in the UI for the current user's row.

### Anti-Pattern 4: Reloading the Page Instead of Re-Fetching User List

**What people do:** After a mutation (create/delete/set-password), call `window.location.reload()` or `router.refresh()` to update the user list.

**Why it's wrong:** Full page reload is jarring UX and loses form state. `router.refresh()` triggers a full RSC re-render which is heavier than needed.

**Do this instead:** After mutation success, call `adminListUsers()` again to update local state. The `revalidatePath` in the server action ensures the cache is cleared. The client re-fetches on success.

### Anti-Pattern 5: Storing User List in RSC Props (Making Page a Server Component)

**What people do:** Convert `admin/users/page.tsx` to an RSC that fetches the user list on render and passes it as props to a client sub-component.

**Why it's wrong:** The create/delete/set-password interactions require client-side state (loading, error, success per-action). The page is already a client component and that's appropriate. Making it RSC+client introduces a split that complicates the re-fetch-after-mutation pattern.

**Do this instead:** Keep the page as a client component. Fetch user list via server action in `useEffect`. This is consistent with the existing pattern.

---

## Integration Points

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `admin/users/page.tsx` (client) → `actions/admin.ts` (server) | Server action call | All admin operations via server actions, never direct Prisma in client |
| `actions/admin.ts` → Better Auth `auth.api` | Direct method call | `headers: await headers()` required for session cookie forwarding on every call |
| Better Auth `removeUser` → Prisma `User` table | SQL DELETE | Cascades to all related app data via `onDelete: Cascade` in schema |
| Admin route → AppShell | None — separate layout | `/admin/...` uses its own minimal layout, not AppShell. No nav changes needed. |

### No External Service Changes

v2.2 touches no external services. Yahoo Finance, Finnhub, and all existing integrations are unchanged.

---

## Confidence Assessment

| Area | Confidence | Basis |
|------|------------|-------|
| Better Auth `auth.api.removeUser()` exists | HIGH | Confirmed in installed package `node_modules/better-auth/dist/plugins/admin/routes.mjs` — `"delete"` route present |
| Better Auth `auth.api.setUserPassword()` exists | HIGH | Confirmed `"set-password"` route in same file |
| Better Auth `auth.api.listUsers()` exists | HIGH | Confirmed `"list"` + `"users"` routes in same file; documented in official docs |
| Prisma cascade on User delete | HIGH | Direct inspection of `prisma/schema.prisma` — all relations use `onDelete: Cascade` |
| Admin plugin `headers` requirement | HIGH | Same pattern used in existing `adminCreateUser()` which works in production |
| DCF bug root cause | MEDIUM | Pattern inferred from symptom; specific line not pinpointed — phase research will diagnose |
| Watchlist name bug root cause | MEDIUM | Field mismatch inferred from symptom; exact field name needs code inspection during fix |

---

## Sources

- Direct codebase inspection: `src/lib/auth.ts` — `admin` plugin configured, `disableSignUp: true`
- Direct codebase inspection: `src/lib/auth-client.ts` — `adminClient()` plugin registered
- Direct codebase inspection: `src/lib/actions/admin.ts` — existing `adminCreateUser()` as pattern template
- Direct codebase inspection: `src/app/admin/layout.tsx` — role guard pattern, redirect behavior
- Direct codebase inspection: `src/app/admin/users/page.tsx` — current create-user UI
- Direct codebase inspection: `prisma/schema.prisma` — `User` model with `role` field; all `onDelete: Cascade` relations verified
- Direct inspection: `node_modules/better-auth/dist/plugins/admin/routes.mjs` — `"delete"`, `"set-password"`, `"list"`, `"create"` routes verified in installed package (better-auth@1.4.18)
- Official Better Auth docs: https://better-auth.com/docs/plugins/admin — `listUsers`, `removeUser`, `setUserPassword` API methods
- Direct codebase inspection: `src/app/globals.css` — CSS custom properties, dark mode configuration
- Direct codebase inspection: `src/components/app-shell.tsx` — nav pattern, active state classes
- Direct codebase inspection: `src/components/depot-card.tsx` — `tabular-nums` convention, color usage
- `.planning/todos/pending/` — bug descriptions for DCF table, watchlist name, number fonts

---

*Architecture research for: Depot Manager v2.2 Housekeeping & Admin*
*Researched: 2026-03-06*
