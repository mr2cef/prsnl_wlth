# Phase 19: Admin User Management - Context

**Gathered:** 2026-03-06
**Status:** Ready for planning

<domain>
## Phase Boundary

Admin can fully manage the user roster through a dedicated, extensible admin page. Includes user list, create, delete (with safeguards), and password reset. Also includes user self-change password (required for forced-change-on-login flow).

</domain>

<decisions>
## Implementation Decisions

### Admin Shell Layout
- Separate admin layout with its own sidebar nav + content area (not nested in main app shell)
- Admin sidebar contains "Users" link (first section, future sections added later)
- Admin link added to main app sidebar bottom, just above sign out — visible only to admin users
- "Back to app" link at bottom of admin sidebar

### User List
- Table with columns: name, email, role, created date, depot count, last active
- "You" badge on admin's own row for quick identification
- Three-dot DropdownMenu per row with "Reset password" and "Delete user" actions
- Delete option disabled/hidden on admin's own row (self-deletion guard)

### Create User
- Integrate existing create-user page into admin layout
- Claude's discretion on whether it becomes a dialog triggered by a button or a sub-page within the admin shell

### Password Reset (Admin)
- Confirmation dialog before reset: warns about session revocation
- Auto-generate random temporary password (admin never types it)
- Show temp password once in dialog with copy button
- Revoke all user sessions on reset
- Flag user for forced password change on next login

### Password Change (User Self-Service)
- "Change Password" option in user menu / profile dropdown
- Requires current password + new password + confirm
- Min 8 characters (consistent with existing validation)
- Password strength indicator bar (weak/medium/strong)

### Forced Password Change (After Admin Reset)
- Blocking modal overlay on any page — user cannot navigate away
- Same form styling as self-change: new password + confirm + strength indicator
- Consistent visual language across all auth-related forms (create user, self-change, forced-change)

### Delete User
- Type username to confirm — strong friction against accidents
- Confirmation dialog shows counts of data being deleted (X depots, Y transactions, Z watchlist entries)
- Revoke all sessions first, then delete
- Prisma cascade handles data cleanup (depots, transactions, shares, watchlist, tags, DCF overrides)

### Claude's Discretion
- Exact admin sidebar styling (consistent with main app sidebar)
- How existing create-user page integrates (dialog vs sub-page)
- Password strength algorithm/thresholds
- Temp password generation method (crypto random, length, character set)
- Table sorting/ordering (by name, created date, etc.)

</decisions>

<specifics>
## Specific Ideas

- All auth-related forms must share the same styling: inputs, buttons, strength indicator, error/success alerts
- The strength indicator appears in both self-change and forced-change password flows
- Admin sidebar mirrors the main sidebar visual pattern but with admin-specific nav items

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/app/admin/layout.tsx`: Admin layout with session + role guard — needs sidebar addition
- `src/app/admin/users/page.tsx`: Create user form — needs integration into new layout
- `src/lib/actions/admin.ts`: `adminCreateUser` server action — pattern for new admin actions
- `src/components/ui/table.tsx`: Table primitives (Table, TableHeader, TableBody, TableRow, TableCell)
- `src/components/ui/dropdown-menu.tsx`: Three-dot action menu
- `src/components/ui/alert-dialog.tsx`: Confirmation dialogs
- `src/components/ui/dialog.tsx`: Modal dialogs
- `src/components/ui/badge.tsx`: "You" badge on admin row
- `src/components/ui/button.tsx`: Button with variants
- `src/components/ui/input.tsx`: Form inputs

### Established Patterns
- Server action pattern: FormData → session check → role guard → `auth.api.*` → revalidatePath
- `auth.api.getSession({ headers: await headers() })` — required on every server-side auth call
- Inline error/success alerts (no toast library)
- Server component shell + client component forms

### Integration Points
- Main app sidebar (`src/components/app-shell.tsx`): Add admin link at bottom for admin users
- Better Auth admin plugin: `auth.api.listUsers()`, `auth.api.removeUser()`, `auth.api.setUserPassword()`, `auth.api.revokeUserSessions()`
- User model: `role` field distinguishes admin from user
- Better Auth client: `authClient.admin.*` for client-side admin operations (if needed)

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 19-admin-user-management*
*Context gathered: 2026-03-06*
