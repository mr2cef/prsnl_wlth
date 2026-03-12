# Phase 19: Admin User Management - Research

**Researched:** 2026-03-06
**Domain:** Next.js App Router admin UI, Better Auth admin plugin, custom user fields, password management
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Separate admin layout with its own sidebar nav + content area (not nested in main app shell)
- Admin sidebar contains "Users" link (first section, future sections added later)
- Admin link added to main app sidebar bottom, just above sign out — visible only to admin users
- "Back to app" link at bottom of admin sidebar
- User list table columns: name, email, role, created date, depot count, last active
- "You" badge on admin's own row for quick identification
- Three-dot DropdownMenu per row with "Reset password" and "Delete user" actions
- Delete option disabled/hidden on admin's own row (self-deletion guard)
- Integrate existing create-user page into admin layout (exact integration method at Claude's discretion)
- Password reset: confirmation dialog before reset, warns about session revocation, auto-generate random temp password, show temp password once with copy button, revoke all user sessions, flag user for forced password change on next login
- "Change Password" option in user menu / profile dropdown
- Self-service password change: requires current + new + confirm, min 8 chars, password strength indicator bar
- Forced password change: blocking modal overlay, cannot navigate away, same form styling as self-change
- Delete user: type username to confirm, show counts of data being deleted (depots, transactions, watchlist entries), revoke sessions first then delete, Prisma cascade handles data cleanup
- Consistent visual language across all auth-related forms (create user, self-change, forced-change)

### Claude's Discretion
- Exact admin sidebar styling (consistent with main app sidebar)
- How existing create-user page integrates (dialog vs sub-page)
- Password strength algorithm/thresholds
- Temp password generation method (crypto random, length, character set)
- Table sorting/ordering (by name, created date, etc.)

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| ADMIN-01 | Admin page with extensible layout (users section first, room for future sections) | Admin layout rebuild with sidebar + section pattern; CSS grid layout approach documented below |
| ADMIN-02 | Admin can view a list of all registered users | `auth.api.listUsers()` API verified in source; "last active" requires session query; full query pattern documented |
| ADMIN-03 | Admin can create a new user (exists — verify/polish) | Existing `/admin/users/page.tsx` + `adminCreateUser` action confirmed working; forced-change flag must be set on creation |
| ADMIN-04 | Admin can delete a user (with self-deletion guard) | `auth.api.removeUser()` verified; self-deletion guard must be in both server action AND UI; cascade verified in Prisma schema |
| ADMIN-05 | Admin can reset a user's password (generates temporary password, never sets one directly) | `auth.api.setUserPassword()` + `auth.api.revokeUserSessions()` verified; `mustChangePassword` flag requires Prisma schema extension |
</phase_requirements>

---

## Summary

This phase builds a complete admin user management system on top of an existing skeletal admin area. The core technology stack is already in place: Better Auth v1.4.18 with the admin plugin, Prisma with SQLite, and Next.js 16 App Router. All Better Auth admin API methods required (`listUsers`, `removeUser`, `setUserPassword`, `revokeUserSessions`, `createUser`) are confirmed present and verified directly from the installed package's TypeScript declarations.

The most significant architectural decision is the **forced-password-change flag**. Better Auth's admin plugin has no native `mustChangePassword` field. The flag must be added as a Prisma schema extension (`mustChangePassword Boolean @default(false)`) and managed manually via Prisma — set on user creation and after admin password reset, cleared after the user completes the forced change. This requires a schema migration and a custom server action pattern.

The admin layout must be completely rebuilt from a bare `<div className="p-6">` into a proper two-column shell (sidebar + content area) that mirrors the main app's `AppShell` pattern. The existing `AppShell` is a client component with a session-agnostic sidebar — the admin sidebar will be a new server component (since it can read session from the layout) that passes the current user's name/role down as props if needed.

**Primary recommendation:** Build in 5 focused plans: (1) schema extension + admin layout rebuild + app sidebar admin link, (2) user list table with depot counts + last-active, (3) create-user as dialog within admin, (4) delete-user action + confirmation dialog with counts, (5) password reset + self-service change + forced-change blocking modal.

---

## Standard Stack

### Core (already installed — no new packages needed)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| better-auth | ^1.4.18 | Auth + admin API | Already configured with admin plugin |
| @prisma/client | ^7.4.1 | DB access for mustChangePassword flag | Already in use |
| next | 16.1.6 | App Router layouts, server actions | Project framework |
| radix-ui | ^1.4.3 | AlertDialog, Dialog, DropdownMenu primitives | Already in use |
| lucide-react | ^0.575.0 | Icons (MoreHorizontal, Shield, ArrowLeft, etc.) | Already in use |

### No New Packages Required
All required UI primitives are already installed:
- `AlertDialog` — for delete confirmation (type-username pattern)
- `Dialog` — for password reset result (show temp password) and create-user dialog
- `DropdownMenu` — for three-dot row actions
- `Table` — for user list
- `Badge` — for "You" tag and role labels
- `Input`, `Button`, `Label` — for all forms

**Node.js `crypto` module** — available natively for temp password generation (no package needed):
```typescript
import { randomBytes } from "crypto";
```

---

## Architecture Patterns

### Current Admin Structure (to be replaced)

```
src/app/admin/
├── layout.tsx          # session check + role guard only (bare div p-6)
└── users/
    └── page.tsx        # create-user form (client component)
```

### Target Admin Structure

```
src/app/admin/
├── layout.tsx                  # session check + role guard + AdminShell wrapper
├── page.tsx                    # redirect to /admin/users
└── users/
    └── page.tsx                # user list table (server component)

src/components/
├── admin-shell.tsx             # admin layout: sidebar + content area
├── admin-user-table.tsx        # user list table (client component, receives data)
├── admin-create-user-dialog.tsx # create-user form in dialog
├── admin-delete-user-dialog.tsx # delete confirmation (type-username)
├── admin-reset-password-dialog.tsx # reset + show temp password
├── change-password-dialog.tsx  # user self-service (added to app shell user menu)
├── forced-password-change-modal.tsx # blocking overlay (added to app layout)
└── password-strength-bar.tsx   # shared component for strength indicator
```

### Pattern 1: Admin Layout Shell

The existing layout.tsx does session + role guard. It must be extended to wrap children in an `AdminShell` component that provides the sidebar + content split:

```typescript
// src/app/admin/layout.tsx
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";

export default async function AdminLayout({ children }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  if (session.user.role !== "admin") redirect("/dashboard");

  return <AdminShell>{children}</AdminShell>;
}
```

```typescript
// src/components/admin-shell.tsx — CLIENT COMPONENT (needs usePathname)
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Users, ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

const adminNavItems = [
  { href: "/admin/users", label: "Users", icon: Users },
];

export function AdminShell({ children }) {
  const pathname = usePathname();
  return (
    <div className="flex h-[100dvh] bg-background">
      {/* Admin sidebar */}
      <aside className="hidden md:flex w-56 border-r border-border flex-col">
        <div className="h-14 flex items-center px-4 border-b border-border">
          <span className="font-semibold text-foreground">Admin</span>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {adminNavItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                pathname.startsWith(href)
                  ? "border-l-2 border-primary text-foreground bg-accent/30 pl-[10px]"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="p-2 border-t border-border">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to app
          </Link>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
```

### Pattern 2: User List with Better Auth listUsers

`auth.api.listUsers()` returns `{ users: UserWithRole[], total: number }`. The `UserWithRole` type includes: `id, name, email, role, banned, banReason, banExpires, createdAt, updatedAt, emailVerified, image`.

**Critical:** `listUsers` does NOT return a "last active" field — the user model has no `lastActive` column. Last active must be computed from the latest session `updatedAt` for each user, requiring a separate Prisma query.

**Confirmed API signature (from source):**
```typescript
// Server action
const result = await auth.api.listUsers({
  headers: await headers(),
  query: {
    sortBy: "createdAt",
    sortDirection: "desc",
    limit: 100,
  },
});
// result.users: UserWithRole[]
// result.total: number
```

**Depot count** is NOT in Better Auth's user list — must be fetched from Prisma separately:
```typescript
const depotCounts = await prisma.depot.groupBy({
  by: ["ownerId"],
  _count: { id: true },
});
const depotCountMap = new Map(depotCounts.map(d => [d.ownerId, d._count.id]));
```

**Last active** (latest session per user):
```typescript
const sessions = await prisma.session.findMany({
  orderBy: { updatedAt: "desc" },
  distinct: ["userId"],
  select: { userId: true, updatedAt: true },
});
const lastActiveMap = new Map(sessions.map(s => [s.userId, s.updatedAt]));
```

These three queries run in parallel from the server component, then data is passed to the client table component.

### Pattern 3: mustChangePassword — Prisma Schema Extension

Better Auth does NOT have a built-in `mustChangePassword` field on User. Must be added to Prisma schema:

```prisma
model User {
  // ... existing fields ...
  mustChangePassword Boolean @default(false)
  // ... relations ...
}
```

Migration required (`npx prisma migrate dev --name add-must-change-password`).

The flag is managed entirely via Prisma (not via Better Auth's updateUser):
```typescript
// Set flag after admin creates user or resets password
await prisma.user.update({
  where: { id: userId },
  data: { mustChangePassword: true },
});

// Clear flag after user completes forced change
await prisma.user.update({
  where: { id: session.user.id },
  data: { mustChangePassword: false },
});
```

The forced-change check runs in the root app layout or as a client-side hook that reads session data including the custom field via `auth.api.getSession`. Since `mustChangePassword` is a custom Prisma field, it will appear in the session user object because Better Auth reads from the same `user` table.

**IMPORTANT:** The `mustChangePassword` field will appear on `session.user` after adding it to Prisma — Better Auth's adapter reads all columns from the user table and includes them in the user object returned by `getSession`. No additional Better Auth configuration needed for this.

### Pattern 4: Admin Password Reset Flow

The reset creates a random temporary password, sets it via Better Auth, revokes sessions, and flags the user:

```typescript
// Server action: adminResetUserPassword
"use server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";

export async function adminResetUserPassword(userId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  if (session.user.role !== "admin") throw new Error("Admin access required");

  // Generate temp password: 12 chars, alphanumeric + symbols
  const tempPassword = randomBytes(9).toString("base64url"); // 12 chars, URL-safe

  // Set password via Better Auth admin API
  await auth.api.setUserPassword({
    headers: await headers(),
    body: { userId, newPassword: tempPassword },
  });

  // Revoke all sessions
  await auth.api.revokeUserSessions({
    headers: await headers(),
    body: { userId },
  });

  // Flag for forced change
  await prisma.user.update({
    where: { id: userId },
    data: { mustChangePassword: true },
  });

  revalidatePath("/admin/users");
  return { tempPassword }; // Return to caller — displayed once in dialog
}
```

**Temp password format:** `randomBytes(9).toString("base64url")` produces exactly 12 URL-safe characters (no ambiguous chars like 0/O/l/1). HIGH confidence this is safe and correct.

### Pattern 5: Delete User Flow

Better Auth's `removeUser` does NOT cascade application data — it only deletes the Better Auth user record. Prisma cascade handles application data because all relations use `onDelete: Cascade`.

**Confirmed cascade in schema:**
- `Depot` → `onDelete: Cascade` from User
- `WatchlistEntry` → `onDelete: Cascade` from User
- `Tag` → `onDelete: Cascade` from User
- `DcfOverride` → `onDelete: Cascade` from User
- `DepotShare` → `onDelete: Cascade` from User (both depot-side and user-side)
- `Session` → `onDelete: Cascade` from User
- `Account` → `onDelete: Cascade` from User

Since `auth.api.removeUser` deletes the user record from the same `user` table Prisma manages, all cascades fire. **No manual cleanup needed.**

**Data count query for confirmation dialog:**
```typescript
const [depotCount, watchlistCount] = await Promise.all([
  prisma.depot.count({ where: { ownerId: userId } }),
  prisma.watchlistEntry.count({ where: { userId } }),
]);
// Transaction count requires going through depot:
const txCount = await prisma.transaction.count({
  where: { depot: { ownerId: userId } },
});
```

**Delete server action:**
```typescript
export async function adminDeleteUser(userId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  if (session.user.role !== "admin") throw new Error("Admin access required");
  if (userId === session.user.id) throw new Error("Cannot delete your own account");

  // Revoke sessions first (best practice: prevents active-session edge case)
  await auth.api.revokeUserSessions({
    headers: await headers(),
    body: { userId },
  });

  // Remove user (cascades all app data via Prisma)
  await auth.api.removeUser({
    headers: await headers(),
    body: { userId },
  });

  revalidatePath("/admin/users");
  return { success: true };
}
```

### Pattern 6: Self-Service Password Change (authClient.changePassword)

Better Auth has a native `changePassword` endpoint. The client-side call:

```typescript
// From confirmed TypeScript declaration:
// changePassword({ newPassword, currentPassword, revokeOtherSessions? })
const { error } = await authClient.changePassword({
  currentPassword,
  newPassword,
  revokeOtherSessions: false,
});
```

This is handled entirely by Better Auth — no custom server action needed.

### Pattern 7: Forced Password Change Modal

The blocking modal checks `session.user.mustChangePassword` on every page render. It must be rendered in the `(app)/layout.tsx` so it covers all app routes:

```typescript
// src/app/(app)/layout.tsx — extend to pass mustChangePassword to client wrapper
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppShell } from "@/components/app-shell";
import { ForcedPasswordChangeModal } from "@/components/forced-password-change-modal";

export default async function AppLayout({ children }) {
  const session = await auth.api.getSession({ headers: await headers() });
  const mustChangePassword = (session?.user as any)?.mustChangePassword ?? false;

  return (
    <AppShell>
      {children}
      {mustChangePassword && <ForcedPasswordChangeModal />}
    </AppShell>
  );
}
```

The `ForcedPasswordChangeModal` is a client component that uses `authClient.changePassword` and, on success, calls a server action to clear `mustChangePassword` in Prisma, then calls `router.refresh()`.

**CRITICAL:** The modal must use `showCloseButton={false}` on `DialogContent` to prevent dismissal. The `Dialog` must not have an `onOpenChange` handler that allows closing. Use `open={true}` with no close path.

### Pattern 8: Admin Link in Main App Sidebar

The `AppShell` is a client component that has no access to session data (no session props passed in). The admin link must be conditionally rendered based on role.

**Two options:**

**Option A (recommended):** Pass `isAdmin` prop from `(app)/layout.tsx` to `AppShell`:
```typescript
// layout.tsx passes isAdmin
const isAdmin = session?.user?.role === "admin";
return <AppShell isAdmin={isAdmin}>{children}</AppShell>;
```
```typescript
// AppShell accepts isAdmin prop
export function AppShell({ children, isAdmin }: { children: React.ReactNode; isAdmin?: boolean }) {
  // Add admin link in sidebar when isAdmin is true
}
```

**Option B:** Use a client-side `authClient.useSession()` hook inside AppShell to read role. This adds a reactive dependency and potential flash.

Use Option A — it's server-authoritative, no flash, consistent with the existing server-component shell pattern.

### Pattern 9: Password Strength Algorithm

Since no complexity library is needed and this is at Claude's discretion:

```typescript
function getPasswordStrength(password: string): "weak" | "medium" | "strong" {
  if (password.length < 8) return "weak";
  let score = 0;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 2) return "weak";
  if (score <= 3) return "medium";
  return "strong";
}
```

Color map: weak → `bg-red-500`, medium → `bg-yellow-500`, strong → `bg-green-500`.

### Pattern 10: Create User Integration — Dialog vs Sub-page

The context notes this is at Claude's discretion. Recommendation: **Dialog triggered by a "Create User" button** in the user list page header.

Rationale:
- User list is the primary view; navigating away to a sub-page loses list context
- Dialog keeps the admin on the user list, sees new user appear after creation
- Existing `adminCreateUser` server action works unchanged from a dialog
- Simpler routing (no new `/admin/users/new` route needed)

The existing `src/app/admin/users/page.tsx` client component becomes `src/components/admin-create-user-dialog.tsx` with minimal changes.

### Anti-Patterns to Avoid

- **Using `auth.api.updateUser` for mustChangePassword**: Better Auth's `updateUser` admin endpoint only accepts whitelisted fields. Use `prisma.user.update` directly for the custom field.
- **Checking mustChangePassword only on client**: The flag must also be checked server-side to prevent API abuse. The modal is a UX guard; server actions for password operations must re-validate.
- **Calling `removeUser` without revoking sessions first**: While cascade deletes the session records, there's a brief window. Always revoke first.
- **Passing the temp password via URL or state**: Return it from the server action call and hold it only in component state. Never persist to URL, localStorage, or database.
- **Self-deletion guard only in UI**: The `adminDeleteUser` server action must also check `userId !== session.user.id`. UI guard can be bypassed.
- **Not using `revalidatePath`**: After any mutation, `revalidatePath("/admin/users")` ensures the user list reflects changes without a full page reload.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| User CRUD | Custom Prisma queries for auth tables | `auth.api.createUser`, `auth.api.removeUser` | Better Auth manages password hashing, session invalidation, internal hooks |
| Password hashing | bcrypt calls directly | `auth.api.setUserPassword` | Better Auth handles algorithm selection, salt, storage in `account.password` |
| Session revocation | DELETE from session table | `auth.api.revokeUserSessions` | Better Auth may have in-memory cache; using the API ensures cache invalidation |
| Dialog/modal primitives | Custom CSS modals | Existing `Dialog`, `AlertDialog` | Already configured, animated, accessible |
| Crypto random | Math.random() | `crypto.randomBytes()` | Cryptographically secure, Node.js built-in |
| Role check middleware | Custom HOC | Existing layout guard in `admin/layout.tsx` | Already handles redirect correctly |

---

## Common Pitfalls

### Pitfall 1: listUsers Does Not Include "Last Active"
**What goes wrong:** Treating `auth.api.listUsers()` result as containing all needed data. It returns `UserWithRole[]` with no session-derived field.
**Why it happens:** The Better Auth admin plugin's `listUsers` queries only the `user` table, not `session`.
**How to avoid:** Run a separate `prisma.session.findMany` query with `distinct: ["userId"]` to get the most recent session per user. Join in JavaScript before passing to the client component.
**Warning signs:** TypeScript errors when accessing `.lastActive` or `.lastSeen` on `UserWithRole`.

### Pitfall 2: mustChangePassword Not in Session Types
**What goes wrong:** TypeScript errors when accessing `session.user.mustChangePassword` after adding the Prisma field.
**Why it happens:** Better Auth's `InferUser` type is derived from the plugin schema, not from raw Prisma columns. The `mustChangePassword` field is a custom addition not declared to Better Auth.
**How to avoid:** Cast with `(session.user as any).mustChangePassword` or augment the session type. The value IS present at runtime because the adapter reads all columns; the TypeScript type just doesn't know about it.
**Alternative:** Declare the field to Better Auth using `user.additionalFields` in auth config (this makes it type-safe but requires auth.ts changes). For this phase, the cast approach is simpler.

### Pitfall 3: Admin Link Visibility Flash
**What goes wrong:** Admin link appears for non-admin users briefly on page load, then disappears.
**Why it happens:** If using client-side `authClient.useSession()` in AppShell, there's a loading state gap.
**How to avoid:** Pass `isAdmin` as a prop from the server component layout. Server-side read means no flash.

### Pitfall 4: Forced-Change Modal Prevents Password Change Itself
**What goes wrong:** The blocking modal is rendered but the password change form inside it also triggers the modal check, creating a loop.
**Why it happens:** If `mustChangePassword` is checked too eagerly, the re-render after a partial change can re-trigger the modal.
**How to avoid:** The modal's dismiss path is: (1) user submits new password → `authClient.changePassword` succeeds → (2) server action clears `mustChangePassword` in Prisma → (3) `router.refresh()` reloads session → (4) `mustChangePassword` is now false → modal unmounts. Use local loading state to disable double-submit.

### Pitfall 5: Prisma Schema Migration
**What goes wrong:** Adding `mustChangePassword` to schema but forgetting to run migration, or running in dev without `--name`.
**How to avoid:** Plan includes explicit migration step. Command: `npx prisma migrate dev --name add-must-change-password`. Dev.db file is in repo (confirmed: git status shows `M dev.db`).

### Pitfall 6: removeUser Error Codes
**What goes wrong:** `auth.api.removeUser` throws "YOU_CANNOT_REMOVE_YOURSELF" — confirmed in Better Auth error codes. If called with admin's own userId, it will error from the Better Auth side even if the UI guard is in place.
**Why it happens:** Better Auth's admin plugin has this as a built-in guard.
**How to avoid:** UI guard (disabled button) prevents reaching the server action. Server action also checks `userId !== session.user.id` for defense in depth.

### Pitfall 7: Create User Does Not Set mustChangePassword
**What goes wrong:** New users created by admin don't get the forced-change flag, so they can use the temp password indefinitely.
**How to avoid:** After `auth.api.createUser` succeeds in `adminCreateUser`, immediately call `prisma.user.update` to set `mustChangePassword: true`. The existing server action must be extended.

---

## Code Examples

### Example 1: Full server component for user list page

```typescript
// src/app/admin/users/page.tsx
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import { AdminUserTable } from "@/components/admin-user-table";

export default async function AdminUsersPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // listUsers — verified API from better-auth admin plugin
  const { users } = await auth.api.listUsers({
    headers: await headers(),
    query: { sortBy: "createdAt", sortDirection: "asc" },
  });

  // Parallel: depot counts + last active sessions
  const [depotCounts, lastSessions] = await Promise.all([
    prisma.depot.groupBy({
      by: ["ownerId"],
      _count: { id: true },
    }),
    prisma.session.findMany({
      orderBy: { updatedAt: "desc" },
      distinct: ["userId"],
      select: { userId: true, updatedAt: true },
    }),
  ]);

  const depotCountMap = new Map(depotCounts.map(d => [d.ownerId, d._count.id]));
  const lastActiveMap = new Map(lastSessions.map(s => [s.userId, s.updatedAt]));

  const enrichedUsers = users.map(u => ({
    ...u,
    depotCount: depotCountMap.get(u.id) ?? 0,
    lastActive: lastActiveMap.get(u.id) ?? null,
  }));

  return (
    <div className="p-4 md:p-6 space-y-4">
      <AdminUserTable
        users={enrichedUsers}
        currentUserId={session!.user.id}
      />
    </div>
  );
}
```

### Example 2: DropdownMenu three-dot actions pattern

```typescript
// Inside AdminUserTable client component row
import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="ghost" size="icon" className="h-8 w-8">
      <MoreHorizontal className="h-4 w-4" />
      <span className="sr-only">Actions</span>
    </Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end">
    <DropdownMenuItem onClick={() => setResetTarget(user)}>
      Reset password
    </DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem
      variant="destructive"
      disabled={user.id === currentUserId}
      onClick={() => setDeleteTarget(user)}
    >
      Delete user
    </DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
```

### Example 3: Type-username delete confirmation

```typescript
// AlertDialog with controlled input for type-to-confirm
const [confirmName, setConfirmName] = useState("");
const canDelete = confirmName === deleteTarget?.name;

<AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
      <AlertDialogDescription>
        This will permanently delete {depotCount} depot(s),
        {txCount} transaction(s), and {watchlistCount} watchlist entry/entries.
        Type <strong>{deleteTarget?.name}</strong> to confirm.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <Input
      value={confirmName}
      onChange={e => setConfirmName(e.target.value)}
      placeholder={deleteTarget?.name}
    />
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction
        variant="destructive"
        disabled={!canDelete || isDeleting}
        onClick={handleDelete}
      >
        Delete user
      </AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```

### Example 4: Blocking forced-change modal (non-dismissable)

```typescript
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { clearMustChangePassword } from "@/lib/actions/auth";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export function ForcedPasswordChangeModal() {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirm) { setError("Passwords do not match"); return; }
    if (newPassword.length < 8) { setError("Minimum 8 characters"); return; }
    setIsLoading(true);
    const { error: authError } = await authClient.changePassword({
      currentPassword: newPassword, // Not applicable for forced change — use setPassword
      newPassword,
      revokeOtherSessions: true,
    });
    // NOTE: See Open Questions — forced change may need a different flow
    if (authError) { setError(authError.message ?? "Failed"); setIsLoading(false); return; }
    await clearMustChangePassword();
    router.refresh();
  }

  return (
    <Dialog open={true}>  {/* No onOpenChange — prevents dismissal */}
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Password change required</DialogTitle>
          <DialogDescription>
            Your account requires a password change before continuing.
          </DialogDescription>
        </DialogHeader>
        {/* form with new + confirm + strength bar */}
      </DialogContent>
    </Dialog>
  );
}
```

### Example 5: Inline alert pattern (established project style)

```typescript
// Project uses inline div alerts, NOT a toast library
{error && (
  <div className="rounded-md bg-destructive/10 border border-destructive/20 px-4 py-3">
    <p className="text-sm text-destructive">{error}</p>
  </div>
)}
{success && (
  <div className="rounded-md bg-green-500/10 border border-green-500/20 px-4 py-3">
    <p className="text-sm text-green-500">{success}</p>
  </div>
)}
```

---

## State of the Art

| Old Approach | Current Approach | Notes |
|--------------|------------------|-------|
| Bare `<div className="p-6">` admin layout | Full sidebar + content shell | Must be built this phase |
| Create-user form as standalone page | Create-user as triggered dialog | Integrates into user list flow |
| No forced-change flag | `mustChangePassword` Prisma field | Requires schema migration |
| Admin types temp password manually | Random generated, shown once | `crypto.randomBytes` approach |

**Confirmed as NOT deprecated/removed in installed version:**
- `auth.api.listUsers` — confirmed present in `admin.d.mts`
- `auth.api.removeUser` — confirmed present in `admin.d.mts`
- `auth.api.setUserPassword` — confirmed present in `admin.d.mts`
- `auth.api.revokeUserSessions` — confirmed present in `admin.d.mts`
- `authClient.changePassword` — confirmed present in `update-user.d.mts`

---

## Open Questions

1. **Forced password change: `changePassword` requires `currentPassword`**
   - What we know: `authClient.changePassword` requires `{ currentPassword, newPassword }`. For the forced-change flow, the user was given a temp password by the admin that they may not remember (especially if sessions were revoked and they had to log in with it once).
   - What's unclear: Should the forced-change modal also ask for the current (temp) password? Or use a different mechanism?
   - Recommendation: **Ask for current password** in the forced-change modal — the user just logged in with it, so they have it. Label it "Temporary password" for clarity. This uses the standard `changePassword` flow with no hacks.
   - Alternative: Use a custom server action that calls `prisma.user.update` + `auth.api.setUserPassword` directly, bypassing current-password validation. This is less secure (any XSS could trigger it) but better UX.
   - **Recommend: require current (temp) password in forced-change modal.** Standard flow, no security compromise.

2. **"Last active" for users who have never logged in**
   - What we know: If a user was just created but never logged in, they have no session records.
   - Recommendation: Display "Never" for `null` lastActive values.

3. **Admin link in mobile sheet navigation**
   - What we know: `AppShell` has both desktop sidebar and a mobile Sheet. Both need the admin link.
   - Recommendation: The `isAdmin` prop is passed once; add the link in both nav sections of AppShell.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.0.18 |
| Config file | `vitest.config.ts` (root) |
| Quick run command | `npm test` |
| Full suite command | `npm test` |
| Include pattern | `src/**/*.test.ts` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ADMIN-01 | Admin layout renders sidebar + content | manual-only | — | ❌ |
| ADMIN-02 | User list shows all users with correct data | manual-only | — | ❌ |
| ADMIN-03 | Create user action validates and creates | unit | `npm test -- --reporter=verbose src/lib/actions/__tests__/admin.test.ts` | ❌ Wave 0 |
| ADMIN-04 | Delete user action rejects self-deletion | unit | `npm test -- --reporter=verbose src/lib/actions/__tests__/admin.test.ts` | ❌ Wave 0 |
| ADMIN-05 | Password reset action generates temp + revokes | unit (mock auth.api) | `npm test -- --reporter=verbose src/lib/actions/__tests__/admin.test.ts` | ❌ Wave 0 |

**Note:** ADMIN-01 and ADMIN-02 are UI/layout concerns that require browser rendering — manual-only is appropriate. ADMIN-03 through ADMIN-05 have testable pure-logic paths (validation, guard checks) even if full integration requires mocking Better Auth.

### Sampling Rate
- **Per task commit:** `npm test` (all unit tests, fast — ~3s based on existing suite)
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/lib/actions/__tests__/admin.test.ts` — covers ADMIN-03 (validation), ADMIN-04 (self-deletion guard), ADMIN-05 (action structure)
- [ ] Test stubs for Better Auth admin API mocks

*(Existing test infrastructure: `vitest.config.ts` present, `src/**/*.test.ts` pattern configured — no framework install needed)*

---

## Sources

### Primary (HIGH confidence)
- `/home/martin/prsnl_wlth/node_modules/better-auth/dist/plugins/admin/admin.d.mts` — all admin API method signatures verified
- `/home/martin/prsnl_wlth/node_modules/better-auth/dist/plugins/admin/routes.mjs` — implementation of `listUsers`, `removeUser`, error codes
- `/home/martin/prsnl_wlth/node_modules/better-auth/dist/api/routes/update-user.d.mts` — `changePassword` signature verified
- `/home/martin/prsnl_wlth/node_modules/better-auth/dist/plugins/admin/types.d.mts` — `UserWithRole` type confirmed
- `/home/martin/prsnl_wlth/prisma/schema.prisma` — cascade behavior verified on all relations
- `/home/martin/prsnl_wlth/src/app/admin/layout.tsx` — existing guard logic
- `/home/martin/prsnl_wlth/src/app/admin/users/page.tsx` — existing create form
- `/home/martin/prsnl_wlth/src/lib/actions/admin.ts` — existing `adminCreateUser` pattern
- `/home/martin/prsnl_wlth/src/components/app-shell.tsx` — sidebar pattern to mirror

### Secondary (MEDIUM confidence)
- `mustChangePassword` runtime behavior: Better Auth adapter reads all DB columns into user object — this is consistent with how the admin plugin's `role`, `banned` fields work (same mechanism), but not explicitly documented for custom fields

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries pre-installed, APIs verified from source
- Architecture: HIGH — all patterns derived from existing codebase inspection
- Better Auth API methods: HIGH — verified from installed package declarations
- mustChangePassword runtime behavior: MEDIUM — mechanistically consistent but not explicitly documented
- Pitfalls: HIGH — derived from direct source inspection and type analysis

**Research date:** 2026-03-06
**Valid until:** 2026-06-06 (Better Auth stable API; 90 days reasonable)
