# Stack Research

**Project:** Depot Manager — v2.2 Housekeeping & Admin
**Researched:** 2026-03-06
**Confidence:** HIGH — verified via Better Auth official docs, codebase inspection, package.json

> **Context:** This is a SUBSEQUENT MILESTONE research file. The existing stack (Next.js 16.1.6, React 19.2.3, Prisma 7.4.1, SQLite, Better Auth 1.4.18, shadcn/ui, yahoo-finance2 v3.13.0, date-fns v4, zod v4, react-hook-form v7, recharts 2.15.4, papaparse 5.5, croner) is already installed and validated. This file covers ONLY what is new or changes for v2.2.

---

## What Does NOT Need to Change

All v2.2 features can be built with the existing stack. No new `npm install` is required.

| v2.2 Feature | How Existing Stack Handles It |
|---|---|
| Admin: list all users | `auth.api.listUsers()` — already in Better Auth admin plugin (installed since v1.0) |
| Admin: delete user | `auth.api.removeUser({ body: { userId } })` — Better Auth admin plugin |
| Admin: change password | `auth.api.setUserPassword({ body: { userId, newPassword } })` — Better Auth admin plugin |
| Admin: reset password | Same as change password — generate a temporary password and call `setUserPassword` |
| Admin: role guard | `session.user.role !== 'admin'` check — already used in `src/lib/actions/admin.ts` |
| Style documentation | Markdown file — no tooling, no new package |
| Bug: watchlist name column | Tailwind CSS fix on existing component — no new library |
| Bug: DCF table columns | Logic fix in existing component — no new library |
| Bug: number font unification | `font-variant-numeric: tabular-nums` CSS — already applied globally, targeted fix |
| DB migration docs | Markdown file — no tooling |

---

## Recommended Stack Additions

### None — Zero New Packages Required

The Better Auth admin plugin is already installed and configured with all required operations.
The `admin` plugin on the server (`src/lib/auth.ts`) and `adminClient` on the client (`src/lib/auth-client.ts`)
are already present. All admin user management operations are available through the existing plugin API.

---

## Better Auth Admin Plugin — Available API Surface

The admin plugin (already installed at `better-auth@1.4.18`) exposes these operations relevant to v2.2:

### Server-Side API (via `auth.api.*` in Server Actions)

```typescript
// List all users (supports search, filter, sort, pagination)
await auth.api.listUsers({ query: { limit: 100 } })

// Create user (already implemented in src/lib/actions/admin.ts)
await auth.api.createUser({ body: { email, name, password, role: 'user' } })

// Hard-delete a user and all their data from the database
await auth.api.removeUser({ body: { userId } })

// Set a user's password (works for admin-initiated password change or reset)
await auth.api.setUserPassword({ body: { userId, newPassword } })

// Revoke all sessions for a user (useful after password change/reset)
await auth.api.revokeUserSessions({ body: { userId } })
```

All server-side calls require `headers: await headers()` to pass the admin session.

### Client-Side API (via `authClient.admin.*`)

```typescript
// Equivalent client-side calls — use when calling from Client Components
await authClient.admin.listUsers({ query: { limit: 100 } })
await authClient.admin.removeUser({ userId })
await authClient.admin.setUserPassword({ userId, newPassword })
```

### Architecture Decision: Use Server Actions (not client-side)

Existing pattern in the codebase is Server Actions (`"use server"`) for all mutation operations
(see `src/lib/actions/admin.ts`). Continue this pattern for all v2.2 admin operations:

- Admin check via `session.user.role !== 'admin'` at the top of every action
- Call `auth.api.*` with `headers: await headers()`
- Return `{ success: true }` or throw on error
- Call `revalidatePath('/admin/users')` after mutations

Do NOT use client-side `authClient.admin.*` for mutations — server actions provide better
security (no client-side role bypass) and are consistent with existing code.

---

## Style Documentation — No Tooling Required

The milestone goal "document app styling patterns" means a written Markdown reference, not a
component library browser (Storybook, Styleguidist, etc.).

Rationale for NOT adding Storybook or similar:
- Small closed project (one dev, small user group) — visual component browser adds no value
- Tailwind 4 + shadcn setup has non-trivial Storybook configuration overhead
- The styling "problems" in v2.2 (watchlist columns, DCF columns, tabular-nums) are bugs, not
  a missing design system. Documentation prevents future bugs; a component browser doesn't.
- Storybook adds ~200 MB to devDependencies with significant CI surface area

The output is a `docs/STYLING.md` file (or equivalent) capturing:
- Color tokens and dark mode conventions
- Typography scale and `tabular-nums` rule
- Layout patterns (card, table row, dialog sizing)
- `format.ts` usage rules (which formatter to call for which data type)

---

## Installation

```bash
# No new packages required for v2.2
# All capabilities are in the existing installed stack
```

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Better Auth admin plugin (existing) | Custom bcrypt password reset endpoint | Never — the admin plugin already exposes `setUserPassword`; building a custom endpoint duplicates functionality and bypasses Better Auth's validation |
| Better Auth admin plugin (existing) | Prisma direct DB write for user deletion | Never for this project — direct DB write bypasses Better Auth session cleanup and leaves orphaned sessions; `removeUser` handles cascading |
| Markdown style doc | Storybook | On larger teams where visual component isolation aids design review. Not warranted for a single-developer private app with stable shadcn/ui foundation |
| Markdown style doc | Docz / Styleguidist | Same as Storybook — adds tooling overhead with no benefit at this project scale |
| Server Actions for admin mutations | API route handlers (`/api/admin/*`) | API routes are valid but inconsistent with the existing codebase pattern and require additional auth middleware setup that Server Actions handle implicitly |

---

## What NOT to Add

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `next-auth` / `passport` | Project already uses Better Auth — adding a second auth library creates conflicts | Better Auth admin plugin (already installed) |
| `nodemailer` / email service | Password "reset" for this closed group = admin sets a temp password and tells the user via other channel. No email delivery needed | `auth.api.setUserPassword()` |
| Storybook or any component browser | 200 MB devDependency overhead, non-trivial Tailwind 4 config, zero benefit for single-dev closed project | Markdown style documentation |
| `bcryptjs` directly for password hashing | Better Auth owns the password hash — bypassing it creates inconsistent hash formats and breaks login | `auth.api.setUserPassword()` which hashes internally |
| User impersonation UI | The admin plugin supports `impersonateUser` but it is out of scope for v2.2 — increases attack surface for a feature that has no stated use case | Not needed |

---

## Stack Patterns for Admin Actions

**Pattern: Server Action with role gate**

```typescript
// All admin actions follow this exact pattern
"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

export async function adminDeleteUser(userId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") {
    throw new Error("Admin access required");
  }

  await auth.api.removeUser({ body: { userId }, headers: await headers() });
  revalidatePath("/admin/users");
  return { success: true };
}
```

**Pattern: Listing users in a Server Component**

```typescript
// In a Server Component (no "use client") — fetch at render time
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

const { users } = await auth.api.listUsers({
  query: { limit: 100, sortBy: "createdAt", sortDirection: "desc" },
  headers: await headers(),
});
```

---

## Version Compatibility

| Package | Version in Use | v2.2 Compatible | Notes |
|---------|---------------|-----------------|-------|
| better-auth | 1.4.18 | YES | `listUsers`, `removeUser`, `setUserPassword`, `revokeUserSessions` all present in 1.x admin plugin |
| @prisma/client | 7.4.1 | YES | No schema changes required for admin features |
| react-hook-form | 7.71.2 | YES | Password change form validation — existing pattern |
| zod | 4.3.6 | YES | Form schema validation — existing pattern |
| shadcn/ui | via radix-ui 1.4.3 | YES | `Table`, `Dialog`, `Button` components sufficient for user list UI |

---

## Sources

- [better-auth.com/docs/plugins/admin](https://better-auth.com/docs/plugins/admin) — `listUsers`, `removeUser`, `setUserPassword`, `revokeUserSessions` API confirmed (HIGH confidence)
- `src/lib/auth.ts` — admin plugin already configured with `admin({ defaultRole: 'user' })` (HIGH confidence)
- `src/lib/auth-client.ts` — `adminClient()` already registered (HIGH confidence)
- `src/lib/actions/admin.ts` — Server Action pattern with role gate already established (HIGH confidence)
- `src/app/admin/users/page.tsx` — Create user UI already partially implemented (HIGH confidence)
- `package.json` — `better-auth@^1.4.18` confirmed installed (HIGH confidence)

---

*Stack research for: v2.2 Housekeeping & Admin (user management, style docs, bug fixes)*
*Researched: 2026-03-06*
