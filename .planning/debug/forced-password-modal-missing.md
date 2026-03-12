---
status: diagnosed
trigger: "Investigate why the forced password change modal does NOT appear when a user with mustChangePassword=true logs in."
created: 2026-03-11T00:00:00Z
updated: 2026-03-11T00:00:00Z
---

## Current Focus

hypothesis: betterAuth() config is missing user.additionalFields for mustChangePassword, so getSession() never returns the field
test: read src/lib/auth.ts and check for additionalFields config
expecting: additionalFields should be present but is not
next_action: report diagnosis

## Symptoms

expected: After admin resets password (mustChangePassword=true), user sees blocking modal on login
actual: User logs in normally, no forced change modal appears
errors: none (silent failure — field simply missing from session)
reproduction: Set mustChangePassword=true in DB, log in as that user
started: Since feature was implemented

## Eliminated

- hypothesis: mustChangePassword column missing from database schema
  evidence: prisma/schema.prisma line 22 has `mustChangePassword Boolean @default(false)` on User model
  timestamp: 2026-03-11

- hypothesis: Layout not checking mustChangePassword
  evidence: src/app/(app)/layout.tsx line 13 reads `(session?.user as any)?.mustChangePassword` and line 18 conditionally renders ForcedPasswordChangeModal
  timestamp: 2026-03-11

- hypothesis: ForcedPasswordChangeModal component is broken
  evidence: Component exists at src/components/forced-password-change-modal.tsx, renders Dialog with open={true} and showCloseButton={false} — looks correct
  timestamp: 2026-03-11

## Evidence

- timestamp: 2026-03-11
  checked: src/lib/auth.ts — full betterAuth() config
  found: NO `user.additionalFields` config exists. The betterAuth() call has only database, trustedOrigins, emailAndPassword, plugins, and session keys. The prior fix plan (19-04) was supposed to add `user.additionalFields` with `mustChangePassword` but it was NEVER actually added.
  implication: Better Auth only includes fields it knows about in session.user. Without `additionalFields` declaring `mustChangePassword`, the field exists in the DB but is never sent to the client via getSession(). The `(session?.user as any)?.mustChangePassword` in layout.tsx always evaluates to `undefined`, which `?? false` coerces to `false`.

- timestamp: 2026-03-11
  checked: layout.tsx line 13
  found: Uses `as any` cast to access mustChangePassword — this masks the fact that the field is not in the type and not in the runtime data
  implication: TypeScript cannot warn that the field is missing because of the `as any` escape hatch

## Resolution

root_cause: |
  The `betterAuth()` config in src/lib/auth.ts is MISSING the `user.additionalFields` configuration
  for `mustChangePassword`. The field exists in the Prisma schema (DB column), but Better Auth
  does not know about it. Without declaring it in `user.additionalFields`, Better Auth's
  `auth.api.getSession()` returns only the default user fields (id, name, email, role, etc.)
  and does NOT include `mustChangePassword`. The layout reads `undefined` which defaults to `false`,
  so the modal never renders.

  The fix from plan 19-04 was supposed to add this config but it was never applied to auth.ts.

fix: |
  Add `user.additionalFields` to the betterAuth() config:

  ```ts
  export const auth = betterAuth({
    database: prismaAdapter(prisma, { provider: "sqlite" }),
    // ... existing config ...
    user: {
      additionalFields: {
        mustChangePassword: {
          type: "boolean",
          defaultValue: false,
          input: false,  // users cannot set this themselves
        },
      },
    },
    // ... rest of config ...
  });
  ```

  After this, `auth.api.getSession()` will include `mustChangePassword` in the user object,
  and the layout's conditional rendering will work. The `as any` cast in layout.tsx can then
  be removed since the field will be part of the inferred Session type.

verification:
files_changed: []
