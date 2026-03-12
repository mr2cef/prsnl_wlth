---
status: diagnosed
trigger: "Investigate why the forced password change modal does NOT work when a user is flagged with mustChangePassword"
created: 2026-03-11T00:00:00Z
updated: 2026-03-11T00:00:00Z
---

## Current Focus

hypothesis: Better Auth does not include mustChangePassword in the session user object because no `user.additionalFields` config is defined in auth.ts, so the layout always reads `undefined` and the modal never renders
test: Check Better Auth docs/source for how custom user fields are exposed in sessions
expecting: Confirmation that custom Prisma fields require explicit `user.additionalFields` config
next_action: Verify by checking Better Auth source or docs

## Symptoms

expected: When mustChangePassword=true on User record, layout renders ForcedPasswordChangeModal as undismissable blocking modal
actual: Modal does not appear (user says "no, that doesn't work")
errors: None reported
reproduction: Flag a user with mustChangePassword=true, log in, expect modal
started: Likely never worked — feature was just implemented

## Eliminated

## Evidence

- timestamp: 2026-03-11T00:01:00Z
  checked: prisma/schema.prisma
  found: mustChangePassword Boolean @default(false) exists on User model
  implication: Database field exists correctly

- timestamp: 2026-03-11T00:02:00Z
  checked: src/app/(app)/layout.tsx
  found: Layout reads `(session?.user as any)?.mustChangePassword ?? false` — uses `as any` cast
  implication: TypeScript doesn't know about this field on user; the cast is hiding the real problem

- timestamp: 2026-03-11T00:03:00Z
  checked: src/lib/auth.ts
  found: Better Auth config has NO `user.additionalFields` configuration. Only plugins: [admin()], session cookie cache, and emailAndPassword settings.
  implication: Better Auth does not know to include mustChangePassword in the session user object. The field exists in Prisma/DB but Better Auth's getSession() won't return it.

- timestamp: 2026-03-11T00:04:00Z
  checked: src/components/forced-password-change-modal.tsx
  found: Component itself looks correct — open={true}, no close button, calls authClient.changePassword then clearMustChangePassword then router.refresh()
  implication: The modal component is fine; the problem is it never gets rendered

- timestamp: 2026-03-11T00:05:00Z
  checked: node_modules/better-auth/dist/plugins/admin/schema.mjs
  found: The admin plugin registers `role` on user via `schema = { user: { fields: { role: { type: "string" ... } } } }` — this is why session.user.role works
  implication: Better Auth plugins register additional fields via a schema object; custom fields need equivalent registration

- timestamp: 2026-03-11T00:06:00Z
  checked: node_modules/@better-auth/core/dist/db/get-tables.mjs (line 135)
  found: `...options.user?.additionalFields` — Better Auth merges user.additionalFields from the config into the user schema
  implication: CONFIRMED — the betterAuth() config accepts `user: { additionalFields: { ... } }` to register custom fields. Without this, mustChangePassword is invisible to Better Auth and stripped from session.user

## Resolution

root_cause: Better Auth's `auth.api.getSession()` does not include custom Prisma fields (like `mustChangePassword`) in the returned `session.user` object unless they are explicitly declared via `user.additionalFields` in the Better Auth config. Since `src/lib/auth.ts` has no such configuration, `session.user.mustChangePassword` is always `undefined`, the `?? false` fallback makes it `false`, and the modal never renders.
fix:
verification:
files_changed: []
