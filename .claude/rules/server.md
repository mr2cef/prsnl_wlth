---
paths:
  - "src/app/**/{page,layout,route}.{ts,tsx}"
  - "src/lib/actions/**"
  - "src/lib/api/**"
  - "src/lib/depot-access.ts"
  - "src/lib/session.ts"
---

# Pages, API routes, server actions

## API routes

- Every route is `export const GET = apiRoute({ params, body, query }, async ({ user, params, body }) => …)` from `src/lib/api/handler.ts`. The wrapper handles session, Zod validation, errors and serialization (including BigInt).
- Always validate request data with a Zod schema. Derive types from the schema.
- Throw errors instead of building responses: `notFound()`, `badRequest()`, `conflict()` from `src/lib/api/errors.ts`. The response format is `{ error, details? }`.
- Returning `undefined` gives 204. Other status codes through the option `status`.
- The only exception without `apiRoute()`: `GET /api/health` for the container healthcheck, without a session.

## Session

- Server pages and layouts: `requireUser()` or `requireAdmin()` (they redirect).
- Server actions: `assertUser()` or `assertAdmin()` (they throw).

## Access to depots

- `src/lib/depot-access.ts` checks reading/writing/managing: `findDepotForUser(id, userId, "read" | "write" | "owner", args)` for one depot, `depotAccessWhere(userId, level)` for lists and nested filters. No `OR: [{ ownerId }, { isPublic }, { shares }]` queries of your own.
- Exception: the plain filter “own depots only” (`ownerId: user.id`).
- No access gives 404, never 403, so private depots do not become visible.
