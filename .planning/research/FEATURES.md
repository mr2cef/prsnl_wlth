# Feature Research

**Domain:** Admin user management, style documentation, and bug fixes — self-hosted stock portfolio app (v2.2)
**Researched:** 2026-03-06
**Confidence:** HIGH

> **Scope note:** This file covers v2.2 features only. All prior features are shipped. Research
> focuses on expected behavior, correct feature boundaries, and implementation complexity for
> NEW features in this milestone only.

---

## Context: What Already Exists

From codebase inspection as of 2026-03-06:

- `src/lib/auth.ts` — Better Auth with `admin` plugin enabled. `disableSignUp: true` — admin creates all users.
- `src/lib/auth-client.ts` — `createAuthClient` with `adminClient()` plugin registered. `authClient.admin.*` methods available client-side.
- `src/app/admin/layout.tsx` — Server-side admin guard: redirects non-admins to `/dashboard`, unauthenticated users to `/login`.
- `src/app/admin/users/page.tsx` — Create user form only. No user list, no delete, no password change.
- `src/lib/actions/admin.ts` — `adminCreateUser` server action: checks `session.user.role === "admin"`, calls `auth.api.createUser()`.
- `src/app/api/users/search/route.ts` — User search endpoint (for depot sharing). Not admin-specific.
- No style documentation file exists anywhere in the repository.
- 4 pending bug-fix todos remain open.

---

## Feature Landscape

### Table Stakes (Users Expect These)

These are the minimum behaviors an admin page must have to be usable. Missing any of these leaves the feature half-built.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| List all users | An admin managing 5-10 users must see who exists before acting on them | LOW | `authClient.admin.listUsers()` available client-side. Returns name, email, role, createdAt. Render as a simple table on the existing `/admin/users` page. |
| Delete user | Remove departed members or test accounts | LOW | `authClient.admin.removeUser({ userId })`. DB adapter handles cascading deletes. Must be gated behind a confirmation dialog to prevent accidents. Do NOT allow admin to delete themselves — guard on `userId !== session.user.id`. |
| Change/reset user password | Admin must be able to unlock a locked-out user | LOW | `authClient.admin.setUserPassword({ userId, newPassword })`. No email required — admin sets a temporary password, shares it out-of-band. This is standard for small trusted-group apps. |
| Confirmation dialog on destructive actions | Prevent accidental delete | LOW | shadcn `AlertDialog` (already used in transaction delete). Consistent with existing patterns. |
| Self-deletion guard | Admin must not be able to delete their own account | LOW | Check `userId !== currentUser.id` before enabling the delete action. |
| Fix watchlist name column empty | Watchlist "Name" column shows blank for all entries | LOW | Field name mismatch in `src/components/watchlist-table.tsx`. Check `companyName` vs `longName` vs `name` against actual API data shape. |
| Fix DCF table accumulating extra columns | DCF sensitivity table grows on every discount rate / terminal value change | LOW | State mutation bug in the DCF table component. Column array is being appended instead of replaced. Fix: recompute column definitions cleanly on input change. |
| Unify number font styles | Inconsistent font weight/size/tabular-nums across financial displays | LOW | Audit all numeric displays. Apply `tabular-nums` and consistent weight universally. Define rules in the style documentation. |
| DB migration docs in README | Fresh-clone setup fails without `prisma generate` + `prisma migrate deploy` | TRIVIAL | Add a "Getting Started" section to README.md covering the 4 setup steps. No code change. |

### Differentiators (Valuable but Not Required for MVP)

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| User metadata in admin list (role, created date) | Admin can see at a glance who is an admin vs user, and when accounts were created | LOW | `listUsers` already returns these fields. Add role badge and formatted date to the table. |
| Inline change-password per user row | Admin can act immediately without navigating to a separate page | LOW | Modal or popover triggered from the user row. Avoids context-switching. One `useState` per row or a single shared dialog with selected user. |
| Style documentation file | Captures conventions (color semantics, typography rules, component patterns) in one place so future phases don't drift | LOW | Written document — no code. Produces immediate value: the number font unification bug fix produces the same information the style doc captures, so they should be done together to avoid duplicate work. |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Password reset via email link | Standard UX pattern elsewhere | No email service configured. Adding email delivery (SMTP, SES, Resend) is disproportionate infrastructure for 3-5 users. | Admin sets a temporary password directly via `setUserPassword`. User changes it on next login via the profile page. |
| User invite link / token flow | More polished onboarding | Requires invite model, token expiry, email delivery. Adds a new Prisma model and background cleanup job for a one-time-per-user operation. | Admin creates user with a temporary password, shares it via Signal/email/other channel. |
| Role management UI (promote to admin) | Useful in larger apps | Dangerous in a small closed app — a single misclick creates an unintended admin. | Role is set at user creation (`role: "user"` default). Changing to admin requires a deliberate manual DB update or seeded admin account. |
| User profile editing by admin (name, email) | Nice to have | Low priority; users can update their own details through standard auth flows. Email change requires re-verification in most auth systems. | Defer unless explicitly requested. |
| Pagination on user list | Required at scale | Overkill — app has fewer than 10 users | Single flat list. Use `limit: 100` on `listUsers` — effectively unlimited for this user base. |
| Audit log of admin actions | Compliance/enterprise requirement | No compliance requirement exists here. Adds a read model, a write path on every admin action, and a display page. | Not needed. |
| Separate admin route per action (delete, change-password) | Clean URL structure | All admin actions on users operate in context of a user row. Separate routes add navigation complexity with no UX benefit. | Single `/admin/users` page with inline actions per user row. |

---

## Feature Dependencies

```
[Better Auth adminClient plugin] (already in auth-client.ts)
    └──required by──> [List Users]
    └──required by──> [Delete User]
    └──required by──> [Change/Reset Password]

[List Users]
    └──enables──> [Delete User] (need userId from list)
    └──enables──> [Change Password] (need userId from list)
    └──enhances──> [Create User] (show result in list immediately after creation)

[Admin Layout guard] (already built)
    └──required by──> all admin features

[Style Documentation]
    └──informs──> [Unify number font styles bug fix] (audit produces the style rules)
    └──produced by──> [Unify number font styles bug fix] (do together)

[Bug fixes] ──independent──> [Admin features]
[DB migration docs] ──independent──> all features
```

### Dependency Notes

- **List Users + Delete/Change Password must be on the same page.** Both delete and change-password require a `userId`. The only way to get that userId is from the user list. One unified `/admin/users` page with an action menu per row is the right UX.
- **Style documentation and number font unification should be done in the same phase.** The audit required for the bug fix produces exactly the information that belongs in the style doc. Doing them separately wastes effort.
- **All admin client-side methods are already wired.** `authClient.admin` is available everywhere. No new server actions required for list/delete/change-password — the Better Auth admin plugin exposes these via its built-in API routes, callable from client components via `authClient.admin.*`.

---

## MVP Definition

### Launch With (v2.2)

- [ ] List all users — table with name, email, role badge, created date
- [ ] Delete user — action button per row, `AlertDialog` confirmation, self-deletion guard
- [ ] Change/reset user password — inline dialog per row, admin sets new password
- [x] Create user — form already built; integrate into user list view so new users appear immediately
- [ ] Fix watchlist name column empty values
- [ ] Fix DCF table accumulating extra columns on input change
- [ ] Unify number font styles app-wide (tabular-nums, consistent weight)
- [ ] Add DB migration steps to README
- [ ] Style documentation — written conventions for color, typography, component patterns

### Add After Validation (v2.x)

- [ ] User profile editing by admin (name, email) — only if users report friction
- [ ] Admin activity log — only if regulatory or audit need emerges

### Future Consideration (v3+)

- [ ] Email-based password reset — only if app grows beyond trusted-group use case
- [ ] Invite link flow — only if onboarding friction becomes a real problem

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| List all users | HIGH | LOW | P1 |
| Delete user | HIGH | LOW | P1 |
| Change/reset password | HIGH | LOW | P1 |
| Fix watchlist name bug | HIGH | LOW | P1 |
| Fix DCF extra columns bug | HIGH | LOW | P1 |
| Unify number font styles | MEDIUM | LOW | P1 |
| DB migration docs | MEDIUM | TRIVIAL | P1 |
| Style documentation | MEDIUM | LOW | P1 |
| User metadata (role, created date) in list | MEDIUM | LOW | P2 |
| Inline change-password dialog per row | MEDIUM | LOW | P2 |

**Priority key:**
- P1: Must ship in v2.2
- P2: Should ship in v2.2 — polish; sequence after P1 work

---

## What "Style Documentation" Means Here

Not a UI feature. A written document (e.g., `STYLES.md` or similar in the project root) capturing existing conventions so future development phases follow them without reverse-engineering the codebase.

Based on codebase inspection, the following conventions are already established:

| Convention | Current Pattern |
|------------|-----------------|
| Number typography | `tabular-nums` Tailwind class on financial figures; `text-2xl font-semibold` for KPI card values — but inconsistent elsewhere (the open bug) |
| Color semantics | `text-green-500` for gains; `text-red-500` / `text-destructive` for losses; `text-muted-foreground` for labels |
| Financial formatting | `src/lib/format.ts` — `formatCurrency`, `formatPercent`, `formatCompact`; all new numeric display must route through this file |
| Card containers | shadcn `Card` / `CardHeader` / `CardContent` for all section containers |
| Loading states | Skeleton components + SWR polling (`getCachedQuoteSWR`); never block renders |
| Destructive action confirmations | shadcn `AlertDialog` — established in transaction delete, must be used consistently |
| Mobile responsiveness | 375px+ minimum; hamburger-only nav; bulk/secondary actions hidden on mobile |
| Dark mode | Default; CSS custom properties via `globals.css`; `oklch` color space |
| Active navigation state | Left border accent (`border-l-2 border-primary`) — not background highlight |
| Inline error display | `bg-destructive/10 border border-destructive/20 rounded-md px-4 py-3` block |
| Inline success display | `bg-green-500/10 border border-green-500/20 rounded-md px-4 py-3` block |

The value: once the number font unification fix is applied, the style doc reflects the actual state of the codebase, and future phases can reference it instead of guessing.

---

## Sources

- Better Auth admin plugin documentation: https://better-auth.com/docs/plugins/admin (HIGH confidence)
- Codebase inspection (ground truth, HIGH confidence):
  - `src/lib/auth.ts` — admin plugin configuration
  - `src/lib/auth-client.ts` — adminClient plugin registration
  - `src/app/admin/layout.tsx` — existing admin guard
  - `src/app/admin/users/page.tsx` — current create-only form
  - `src/lib/actions/admin.ts` — adminCreateUser server action
  - `src/app/globals.css` — CSS variables and color conventions
- Pending todos: `.planning/todos/pending/` (4 open bugs confirmed)
- Project context: `.planning/PROJECT.md`

---

*Feature research for: v2.2 Housekeeping & Admin — self-hosted stock portfolio app*
*Researched: 2026-03-06*
