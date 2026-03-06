# Pitfalls Research

**Domain:** Stock portfolio tracker — v2.2 Admin User Management, Style Documentation, Bug Fixes
**Researched:** 2026-03-06
**Confidence:** HIGH — findings based on direct codebase analysis of all affected files, confirmed Better Auth admin plugin API docs (fetched live), and known Next.js + Prisma integration behaviors

---

## Critical Pitfalls

### Pitfall 1: Admin Can Delete Themselves — No Guard in Existing Action

**What goes wrong:**
`adminCreateUser` in `src/lib/actions/admin.ts` correctly gates on `session.user.role !== "admin"`, but when `deleteUser` and `setUserPassword` actions are added, there is no check preventing the admin from deleting their own account. Better Auth's `removeUser` endpoint added a self-deletion guard after v1.3.4 (GitHub issue #4652, closed). The project is on `better-auth ^1.4.18`, so the server-side call itself will now reject self-deletion — but the UI could still try to issue the request (confusing UX), and any custom wrapper that calls `prisma.user.delete()` directly instead of `auth.api.removeUser()` would have no protection at all.

**Why it happens:**
Developers add a delete button in the user list, wire it to the server action, and test with a second user account. Self-deletion is not tested because the admin is not testing against themselves. The guard only becomes relevant when the admin notices the "Delete" button visible on their own row.

**How to avoid:**
In the admin user list UI: hide or disable the delete button when `row.id === session.user.id` — never render an affordance the user cannot complete. In the server action: add an explicit guard `if (targetUserId === session.user.id) throw new Error("Cannot delete your own account")` before calling `auth.api.removeUser(...)`. Always use `auth.api.removeUser()` — never bypass to `prisma.user.delete()` directly, since the bypass skips Better Auth's internal session invalidation logic.

**Warning signs:**
- The delete button is visible on the admin's own row in the user list
- The delete action does not check `targetUserId !== session.user.id`
- Code calls `prisma.user.delete({ where: { id } })` instead of `auth.api.removeUser`

**Phase to address:**
Admin page — user list and delete action. Add the self-deletion guard as the first thing in the delete server action before any other logic.

---

### Pitfall 2: setUserPassword Requires Passing `headers` — Breaks Silently Without It

**What goes wrong:**
`auth.api.setUserPassword({ body: { userId, newPassword }, headers: await headers() })` requires the `headers` argument so Better Auth can validate the admin session. If `headers` is omitted (as it easily is when copying the `createUser` pattern, which also requires `headers`), the call throws an authorization error — but the error message from Better Auth is generic ("Unauthorized") with no indication that the cause is a missing headers argument. The developer may spend time debugging whether the admin role check is broken or the plugin is misconfigured.

**Why it happens:**
`auth.api.createUser` already requires `headers` and the existing `adminCreateUser` action passes them correctly. When adding `setUserPassword`, developers sometimes assume the body payload (`userId` scoped to the admin plugin) is sufficient authorization and omit `headers`. The TypeScript types for Better Auth admin methods do not make `headers` required at the type level, so the omission compiles without error.

**How to avoid:**
Every `auth.api.*` call in a server action must pass `headers: await headers()`. Treat this as a non-negotiable pattern in this codebase. When copying `adminCreateUser` as a template for new admin actions, copy the headers line too. Add a comment in the server action file: `// NOTE: headers() is required for Better Auth session validation — never omit`.

**Warning signs:**
- New admin action returns 401/403 despite the user being a confirmed admin
- `auth.api.*` call in the server action does not include `headers: await headers()`
- Error message is "Unauthorized" with no further context

**Phase to address:**
Admin page — password change and reset server actions. Include the headers line in the template for every new admin action.

---

### Pitfall 3: User List Is a Client Component Requiring Manual Refresh After Mutations

**What goes wrong:**
The existing `/admin/users/page.tsx` is a `"use client"` component. When delete or password-change actions complete, the UI does not automatically reflect the updated user list — the admin must manually reload the page to see changes. The existing `revalidatePath("/admin/users")` call in `adminCreateUser` would refresh the server component, but a client component does not re-fetch its data from `revalidatePath` alone unless the page is a server component backed by a data fetch.

**Why it happens:**
The current page only has a create form (no list); adding a live user list requires a data source. If the admin page stays a pure `"use client"` component, it needs either a client-side fetch with state, or the list must live in a server component wrapper. Developers who add a list by fetching users in a `useEffect` inside the existing client component get a snapshot that does not update after mutations without an explicit re-fetch.

**How to avoid:**
Split the admin page into a server component shell and a client component for interactive forms. The server component fetches the user list via `auth.api.listUsers(...)` at render time (with `headers: await headers()`); `revalidatePath("/admin/users")` after each mutation triggers a re-render of the server component and refreshes the list automatically. The form/dialog components remain `"use client"`. This is the same pattern used across the existing app (depot pages, holdings pages).

**Warning signs:**
- User list is fetched in `useEffect` inside a `"use client"` page component
- After deleting a user, the deleted user is still visible until page reload
- `revalidatePath("/admin/users")` is called in server actions but the page is a client component with local state

**Phase to address:**
Admin page — user list. Design server/client split before writing any list rendering code.

---

### Pitfall 4: Cascade Delete Is Set Up Correctly — But Verifying It Is Not Skipped

**What goes wrong:**
The Prisma schema has `onDelete: Cascade` on all user-related models (`WatchlistEntry`, `Tag`, `DcfOverride`, `DepotShare`, `Depot`, `Session`, `Account`). This means deleting a user via `auth.api.removeUser()` will cascade and delete all their data — depots, transactions, watchlist, DCF overrides. This is the intended behavior for a closed trusted group. The pitfall is not in the design; it is in skipping a manual verification that the cascade actually works end-to-end. SQLite with Prisma requires `pragma foreign_keys = ON` at the connection level. If the Prisma `datasource` does not have foreign key enforcement enabled, cascades silently do nothing and orphaned records accumulate.

**Why it happens:**
SQLite does not enforce foreign keys by default. Prisma's SQLite adapter enables them via `PRAGMA foreign_keys = ON` automatically when `referentialIntegrity` is set correctly in `schema.prisma`. Most setups work correctly, but developers assume cascades work without verifying against the live SQLite file. The test scenario (delete a user, check the DB) is typically skipped because "Prisma handles it."

**How to avoid:**
After implementing the delete action, verify manually: create a test user, add a depot + transaction + watchlist entry, delete the user via the admin page, then inspect `dev.db` with `sqlite3 dev.db "SELECT COUNT(*) FROM depot WHERE ownerId = '<deleted-user-id>'"`. The result must be `0`. Add this as an explicit UAT checklist item in the admin phase VERIFICATION.md.

**Warning signs:**
- After deleting a user, `SELECT COUNT(*) FROM depot` is unchanged
- Prisma schema.prisma does not specify `referentialIntegrity = "foreignKeys"` for SQLite
- The `prisma.$executeRaw` or connection pool configuration overrides the default PRAGMA setting

**Phase to address:**
Admin page — delete user action. Include a cascade verification step in the VERIFICATION.md.

---

### Pitfall 5: Style Documentation Describes What Was, Not What Is — Goes Stale Immediately

**What goes wrong:**
Style documentation written as a snapshot ("components use X pattern") becomes incorrect within one sprint. If the style guide is written as static facts ("we use `text-sm text-muted-foreground` for secondary text"), every future component added without updating the guide diverges silently. After two months, the guide is partly wrong and developers stop trusting it. It becomes cruft rather than a constraint.

**Why it happens:**
Style documentation is often written as a one-time deliverable. The effort goes into the prose; there is no mechanism to keep it accurate. The codebase evolves; the doc does not.

**How to avoid:**
Write the style guide as a decision record + pattern catalog, not a list of facts. For each pattern, include: (1) the canonical example — a specific component file and line number where the pattern is exemplified; (2) the rationale — why this pattern is used; (3) the anti-pattern to avoid. The canonical example acts as a living reference: if the example file changes, it is a signal to update the guide. Keep the guide to one or two markdown files, scoped to the existing conventions that actually require explanation. Do not attempt to document every Tailwind class used — document only the decisions that are non-obvious or that have been violated in the past.

**Warning signs:**
- Style guide describes patterns that no longer exist in the codebase (e.g., old component names)
- Style guide was written once and has no modification date or changelog
- No file paths or component references are included — only abstract descriptions

**Phase to address:**
Style documentation phase. Write it last among the housekeeping phases so it reflects the final state of the codebase after bug fixes are merged.

---

### Pitfall 6: Fixing the Watchlist Name Bug Without Understanding the Root Cause

**What goes wrong:**
The watchlist name bug is that a newly-added stock shows `name: null` in the watchlist row. The root cause: when a ticker is added, `prisma.stock.upsert({ create: { ticker }, update: {} })` creates a `Stock` row with only the ticker — no name, no currency. The `POST /api/watchlist/entries` response returns `entry.stock?.name ?? null`, which is `null` because the Stock row was just created empty. The name is only populated after `warmTickerCache` runs and a `fundamentalsCache` fetch updates `Stock.name`. If the bug fix sets `name` to the `selectedStock.name` from the Yahoo search result (which the frontend already has via `TickerSearchInput`), the name is populated immediately from the search payload — but this must happen in the API response or the client-side optimistic update, not just in the DB.

**Why it happens:**
The developer sees the null name in the watchlist row and tries to fix it by patching the UI, not the data flow. Patching only the UI (showing `selectedStock.name` before the API responds) creates a race condition: the optimistic name disappears and resets to null if the component re-renders before `warmTickerCache` populates the DB.

**How to avoid:**
Fix it in the API: after `warmTickerCache` runs synchronously for a new stock, re-fetch `Stock.name` from the DB and include it in the POST response. Alternatively, update `prisma.stock.upsert` to set `name` from the Yahoo search result if it is passed in the request body (the client already has `selectedStock.name`). Either way: the POST response must include the populated name, not just the value from the just-created empty Stock row. Update `add-to-watchlist-dialog.tsx` to pass `name: selectedStock.name` in the POST body, and update the API to use it in the upsert.

**Warning signs:**
- Watchlist row shows "—" for the name column after adding a stock, then shows the name after page reload
- The POST response includes `name: null` even though the stock has a known short name from the search result
- The fix only patches the client-side `WatchlistRow` state without updating what the API returns

**Phase to address:**
Bug fix phase. Fix data flow in `POST /api/watchlist/entries` — pass `name` from the search result in the request body and persist it via `stock.upsert`.

---

### Pitfall 7: DCF Sensitivity Table Bug — Two generateAxis Calls Instead of One

**What goes wrong:**
The DCF sensitivity table computes the sensitivity matrix in `useMemo` using locally-scoped `discountRates` and `growthRates` arrays. Then, separately, `sensitivityDiscountRates` and `sensitivityGrowthRates` are recomputed via two additional `generateAxis` calls for rendering the table headers. If `generateAxis` is called with the same inputs, both arrays should be identical — but `generateAxis` calls `parseFloat` with `toFixed(4)` rounding, which means floating-point edge cases can produce arrays that are identical in value but differ in tiny rounding artifacts. The bigger issue: if `inputs.discountRate` changes between the `useMemo` computation and the render-time `generateAxis` calls, the header axes are out of sync with the matrix. This creates a table where the highlighted "current inputs" cell is in the wrong column or row.

**Why it happens:**
`generateAxis` is a pure function called twice instead of once. In React, this is fine as long as inputs are stable — but React renders can interleave state updates and reads. The fix is to derive `sensitivityDiscountRates` and `sensitivityGrowthRates` inside the same `useMemo` that computes the matrix, returning them as a tuple `[matrix, discountRates, growthRates]`.

**How to avoid:**
Refactor `sensitivityMatrix` useMemo to return all three values: `{ matrix, discountRates, growthRates }`. Destructure at the call site. Remove the two standalone `generateAxis` calls outside the memo. This guarantees the header axes are always consistent with the matrix values.

**Warning signs:**
- The highlighted "current value" cell in the sensitivity table is in the wrong row or column
- Changing the discount rate input quickly causes the header and matrix to briefly disagree
- `generateAxis` is called more than once with the same arguments in the same render

**Phase to address:**
Bug fix phase. Refactor the `sensitivityMatrix` useMemo in `dcf-calculator.tsx` to return a single consistent data structure.

---

### Pitfall 8: Number Font Unification — Missing `tabular-nums` on Some Financial Components

**What goes wrong:**
The project established `tabular-nums` as the convention for all financial figures in v2.0 (PROJECT.md key decisions). As of v2.2, several components with financial figures are missing `tabular-nums`: `bulk-transaction-form.tsx`, `depot-performance-chart.tsx`, `depot-performance-section.tsx`, `depot-holdings-section.tsx`, `watchlist-client.tsx`, `add-transaction-dialog.tsx`, and the watchlist and depot pages. If these are "fixed" by adding `tabular-nums` to individual elements, the coverage will be incomplete and future components will not inherit the convention.

**Why it happens:**
`tabular-nums` is a Tailwind utility class that must be applied per-element — there is no way to make it a global default for all text. Developers add it to new components when they remember to, but existing components from v1.x predate the convention and were never updated.

**How to avoid:**
The correct fix is an audit pass, not piecemeal patching. `grep -rn "tabular-nums" src/` reveals current coverage; the missing instances are in components that display financial figures (prices, quantities, P&L). For each missing instance, add `tabular-nums` to the className of the number-bearing element. Do not attempt to add it globally to `body` — it applies to all text and has unintended effects on non-numeric content. Scope it to `<td>`, `<span>`, `<p>` elements that render numbers.

**Warning signs:**
- Prices on the holdings page align correctly but prices on the bulk transaction form do not
- Number columns shift width as values change (proportional vs. tabular rendering)
- New components added after v2.0 do not include `tabular-nums` on financial display elements

**Phase to address:**
Bug fix / display enhancements phase. Run `grep -rn "tabular-nums" src/` before and after to measure coverage improvement.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Bypassing `auth.api.removeUser` with `prisma.user.delete` | Avoids Better Auth API overhead | Skips session invalidation, misses self-deletion guard, bypasses plugin hooks | Never |
| Fetching user list in `useEffect` inside a client component | No page architecture change needed | List is stale after mutations; requires manual refresh to reflect deletes/adds | Never — use server component wrapper |
| Writing style guide as static prose without file references | Faster to write | Goes stale; developers stop trusting it | Never for a living codebase |
| Fixing watchlist name bug with only a client-side optimistic update | Visible name appears immediately | Name reverts to null on next re-render from server data | Never — fix at the API response level |
| Adding `tabular-nums` only to newly-touched components | Minimal change surface | Inconsistent number alignment creates visual noise | Never — do a full audit pass |
| Calling `generateAxis` twice in DCF render | No refactor needed | Header axes can desync from matrix on rapid input changes | Never — use single useMemo |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Better Auth `auth.api.setUserPassword` | Omitting `headers: await headers()` — compiles, fails at runtime with "Unauthorized" | Always pass `headers: await headers()` in every `auth.api.*` call inside a server action |
| Better Auth `auth.api.removeUser` | Calling it and assuming the session cache is immediately consistent | `removeUser` invalidates sessions server-side; the admin's own UI session is unaffected; client sees no change until next navigation |
| Better Auth `auth.api.listUsers` | Passing `query` parameters without `headers` | `listUsers` also requires `headers: await headers()` for admin session validation |
| Next.js `revalidatePath` after server action | Called inside a `"use client"` component (invalid) | `revalidatePath` is a server-only function — call it in the server action, not in client component handlers |
| Prisma SQLite cascade delete | Assuming cascades work without testing against the actual DB file | Verify with `sqlite3 dev.db` query after deleting a test user; orphaned rows indicate missing PRAGMA or misconfigured referential integrity |
| shadcn/ui Tailwind v4 CSS variables | Editing `globals.css` color values directly during style documentation without understanding OKLCH | The CSS variables use OKLCH (`oklch(0.129 0.042 264.695)`) — do not convert to hex/hsl in the style guide; document OKLCH values as-is |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Fetching user list on every admin page render without caching | Admin page is slow for large user counts | User list is small (closed trusted group); `auth.api.listUsers` with default limit 100 is acceptable without extra caching at this scale | Only relevant if user count exceeds ~500 |
| `revalidatePath("/admin/users")` invalidating unrelated cached routes | Pages unrelated to admin briefly show stale data or re-render unnecessarily | This is a known Next.js behavior; acceptable for small apps with infrequent admin mutations | Not a practical issue for a small trusted user group |
| Style documentation build step that lints against style guide | None — this is a non-issue for a static markdown doc | Style guide is documentation, not a build artifact; no tooling needed | N/A |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Admin server actions without server-side role check | Any authenticated user who discovers the action endpoint can call it | Every admin server action must check `session.user.role !== "admin"` before any operation — already done in `adminCreateUser`; must be replicated in deleteUser, setPassword, listUsers actions |
| Admin page not protected by server-side layout redirect | Non-admin users can access `/admin/*` routes directly | The `src/app/admin/layout.tsx` already handles this with `redirect("/dashboard")` — do not move the check to client-side only |
| Displaying plaintext temporary passwords in the UI after user creation | Admin can screenshot/log the password; it lingers in the DOM | The existing `adminCreateUser` shows only a "created successfully" message without echoing the password — maintain this pattern for reset operations; never return the new password in the API response |
| Password change action does not validate minimum length server-side | Weak passwords accepted if client validation is bypassed | The existing `adminCreateUser` checks `password.length < 8` server-side; replicate this in setPassword actions |
| Admin page accessible without HTTPS in production | Password resets transmitted in cleartext | This is a deployment concern, not a code concern; document in style/conventions guide that admin operations require HTTPS |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| No confirmation dialog before deleting a user | Admin accidentally deletes a user with one click | Require a confirmation: show the user's email in the confirmation text — "Delete user jane@example.com? This removes all their data." |
| Password reset shows the new password to the admin | Admin must securely transmit a generated password out-of-band | Do not show the new password; instead, show "Password reset successfully. The user must be notified via secure channel." |
| User list shows system fields (role: "user", banned: false) prominently | Visual noise for a simple small-group admin page | Show name + email + created date; hide or collapse advanced fields unless needed |
| Watchlist shows "—" for stock name after add | User sees missing data and may think the add failed | Fix the API response to return a populated name; show a loading state while cache warm runs rather than a null dash |
| Style guide written with light-mode screenshots/examples | Dark-mode app looks different from documented examples | All style guide examples must reference dark-mode context; the app is dark-mode by default (`globals.css .dark` is the primary theme) |

---

## "Looks Done But Isn't" Checklist

- [ ] **Admin delete user:** Delete button is hidden or disabled on the admin's own row — verify by inspecting the rendered user list while logged in as admin
- [ ] **Admin delete user cascade:** After deleting a test user, run `sqlite3 dev.db "SELECT COUNT(*) FROM depot WHERE ownerId='<deleted-id>'"` — result must be `0`
- [ ] **Admin setUserPassword headers:** The server action includes `headers: await headers()` — verify the action source before shipping
- [ ] **Admin page server/client split:** User list data comes from a server component fetch (not `useEffect`) — verify by checking whether the page file has `"use client"` at the top; the list-bearing component should not
- [ ] **Watchlist name after add:** Add a new stock to the watchlist — the name column shows the stock's short name, not "—", without requiring a page reload
- [ ] **DCF sensitivity table sync:** Change the discount rate input — the highlighted "current value" cell in the sensitivity table moves to the correct column immediately, without a brief misalignment
- [ ] **tabular-nums audit:** `grep -rn "tabular-nums" src/` output covers all financial display components — spot-check `bulk-transaction-form.tsx` and `add-transaction-dialog.tsx`
- [ ] **Style guide file references:** Every pattern in the style guide includes at least one concrete file path and class name from the actual codebase
- [ ] **Admin actions role check:** Every server action in `src/lib/actions/admin.ts` begins with a session fetch and `role !== "admin"` guard — no action skips this step
- [ ] **Confirmation on delete:** Admin user delete triggers a confirmation dialog showing the target user's email before proceeding

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Admin deletes themselves — app loses admin access | HIGH | Requires direct DB access: `sqlite3 dev.db "UPDATE user SET role='admin' WHERE email='admin@example.com'"` then restart app; add the self-deletion guard immediately |
| Cascade delete not working — orphaned data accumulates | MEDIUM | Enable SQLite foreign keys via Prisma config; write a one-time cleanup migration to remove orphaned rows; add cascade verification to the UAT checklist |
| setUserPassword fails silently — headers omitted | LOW | Add `headers: await headers()` to the action; redeploy; no data migration needed |
| Style guide goes stale | LOW | Add file path references to each pattern; update the guide when the referenced pattern changes in the codebase |
| Watchlist name fix only patches the client state | LOW | Revert client patch; fix at the API response level in `POST /api/watchlist/entries`; return the name from the search-result upsert |
| DCF sensitivity table desync | LOW | Refactor `sensitivityMatrix` useMemo to return `{ matrix, discountRates, growthRates }` as a single value; remove the standalone `generateAxis` render-time calls |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| Admin self-deletion | Admin user management phase | Delete button hidden on own row; server action guard confirmed in source; no DB trigger from self-delete attempt |
| setUserPassword missing headers | Admin user management phase | Every `auth.api.*` call in admin actions has `headers: await headers()` |
| User list stale after mutations | Admin user management phase | Delete a user — list updates without page reload; server component pattern confirmed |
| Cascade delete not verified | Admin user management phase | Manual SQLite verification in VERIFICATION.md checklist |
| Style guide goes stale | Style documentation phase | Every pattern has a file reference; guide written after bug fixes are merged |
| Watchlist name bug | Bug fix phase | Add stock → name shows immediately without page reload |
| DCF sensitivity table axis desync | Bug fix phase | Single `useMemo` returning `{ matrix, discountRates, growthRates }`; no standalone `generateAxis` calls at render time |
| Missing `tabular-nums` on financial components | Bug fix / display phase | Pre/post grep count confirms coverage improvement across all financial display components |

---

## Sources

- Codebase: `/home/martin/prsnl_wlth/src/lib/actions/admin.ts` — existing `adminCreateUser` pattern; session + role check; `revalidatePath` usage
- Codebase: `/home/martin/prsnl_wlth/src/app/admin/layout.tsx` — server-side role guard; redirect pattern
- Codebase: `/home/martin/prsnl_wlth/src/app/admin/users/page.tsx` — current `"use client"` structure; no list yet
- Codebase: `/home/martin/prsnl_wlth/src/lib/auth.ts` — Better Auth admin plugin configuration; `defaultRole: "user"`
- Codebase: `/home/martin/prsnl_wlth/prisma/schema.prisma` — `onDelete: Cascade` on all user relations confirmed
- Codebase: `/home/martin/prsnl_wlth/src/app/api/watchlist/entries/route.ts` — `stock.upsert` creates empty Stock; `name` comes from DB not search result
- Codebase: `/home/martin/prsnl_wlth/src/components/dcf-calculator.tsx` — dual `generateAxis` calls at lines 258–259 vs. useMemo at lines 214–215
- Codebase: `grep -rn "tabular-nums" src/` — 42 hits; missing from bulk-transaction-form, depot-holdings-section, watchlist-client, add-transaction-dialog
- Better Auth admin plugin docs (fetched 2026-03-06): https://better-auth.com/docs/plugins/admin — `setUserPassword`, `removeUser`, `listUsers` parameter requirements
- Better Auth self-deletion fix: https://github.com/better-auth/better-auth/issues/4652 — closed in v1.3.4+; project is on ^1.4.18
- Next.js server action security: https://blog.arcjet.com/next-js-server-action-security/ — origin check, POST-only enforcement

---
*Pitfalls research for: Depot Manager v2.2 Admin User Management, Style Documentation, Bug Fixes*
*Researched: 2026-03-06*
