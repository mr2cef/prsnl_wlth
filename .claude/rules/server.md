---
paths:
  - "src/app/**/{page,layout,route}.{ts,tsx}"
  - "src/lib/actions/**"
  - "src/lib/api/**"
  - "src/lib/depot-access.ts"
  - "src/lib/session.ts"
---

# Seiten, API-Routen, Server-Actions

## API-Routen

- Jede Route ist `export const GET = apiRoute({ params, body, query }, async ({ user, params, body }) => …)` aus `src/lib/api/handler.ts`. Session, Zod-Validierung, Fehler und Serialisierung (inkl. BigInt) übernimmt der Wrapper.
- Request-Daten immer mit einem Zod-Schema validieren. Typen aus dem Schema ableiten.
- Fehler werfen statt Responses bauen: `notFound()`, `badRequest()`, `conflict()` aus `src/lib/api/errors.ts`. Antwortformat ist `{ error, details? }`.
- Rückgabe `undefined` ergibt 204. Andere Statuscodes über die Option `status`.
- Einzige Ausnahme ohne `apiRoute()`: `GET /api/health` für den Container-Healthcheck, ohne Session.

## Session

- Server-Seiten und Layouts: `requireUser()` bzw. `requireAdmin()` (leiten um).
- Server-Actions: `assertUser()` bzw. `assertAdmin()` (werfen).

## Zugriff auf Depots

- Lesen/Schreiben/Verwalten prüft `src/lib/depot-access.ts`: `findDepotForUser(id, userId, "read" | "write" | "owner", args)` für ein Depot, `depotAccessWhere(userId, level)` für Listen und verschachtelte Filter. Keine eigenen `OR: [{ ownerId }, { isPublic }, { shares }]`-Abfragen.
- Ausnahme: der reine Filter „nur eigene Depots“ (`ownerId: user.id`).
- Kein Zugriff ergibt 404, nie 403, damit private Depots nicht sichtbar werden.
