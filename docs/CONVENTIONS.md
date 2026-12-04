# Coding Standards

Verbindliche Regeln für den Code. Alles Visuelle (Tokens, Layout, Komponenten-Styling) steht in [`STYLE-GUIDE.md`](./STYLE-GUIDE.md).

Regeln mit einem Issue-Verweis beschreiben den **Zielzustand** von v0.2.0. Neuer Code folgt ihnen sofort, bestehender Code wird im genannten Issue umgestellt.

## Werkzeuge

| Befehl              | Zweck                                                                     |
| ------------------- | ------------------------------------------------------------------------- |
| `npm run check`     | Typecheck, Lint, Format-Check und Tests. **Muss vor jedem PR grün sein.** |
| `npm run format`    | Prettier auf alles anwenden                                               |
| `npm run lint:fix`  | Automatisch behebbare ESLint-Fehler korrigieren                           |
| `npm run typecheck` | `tsc --noEmit`                                                            |

- **Prettier** entscheidet über die Formatierung (doppelte Anführungszeichen, Semikolons, Zeilenbreite 100, sortierte Tailwind-Klassen). Formatierung wird nicht von Hand diskutiert.
- **ESLint** prüft unter anderem Import-Reihenfolge, `import type`, `eqeqeq`, `no-console` und `no-explicit-any`. Ausnahmen per `eslint-disable` nur mit Begründung im selben Kommentar.
- Reine Formatierungs-Commits kommen in `.git-blame-ignore-revs`.

## Grundprinzip: Erst abstrahieren, dann schreiben

**Code wird nie doppelt geschrieben.** Das ist die wichtigste Regel in diesem Dokument.

1. **Vor dem Schreiben suchen.** Erst in `src/lib/` und `src/components/` nach einer passenden Funktion, einem Wrapper oder einer Komponente suchen. Gibt es etwas Ähnliches, wird es erweitert und nicht daneben neu geschrieben.
2. **Vor dem Schreiben überlegen**, ob ein Abstraktionsschritt den Code klarer macht: ein Wrapper für wiederkehrende Abläufe (z. B. `apiRoute()`), ein Helper für wiederkehrende Abfragen (z. B. `findDepotForUser()`), ein gemeinsames Schema, eine gemeinsame Komponente.
3. **Zusammenführen, sobald ein Muster zweimal auftaucht.** Wer beim Schreiben ein bestehendes Muster wiedererkennt, führt beide Stellen zu einer gemeinsamen Abstraktion zusammen, statt zu kopieren und anzupassen.
4. **Grenze:** Abstrahiert wird nur, was mehrfach vorkommt _und_ dasselbe bedeutet. Was nur zufällig ähnlich aussieht, bleibt getrennt. Eine Abstraktion muss den Code einfacher machen, nicht nur kürzer.

## Schichten: Wo gehört welcher Code hin?

```
src/
  app/              Routen: Seiten und API-Handler. Dünn, nur orchestrieren.
  components/       React-Komponenten. Darstellung und UI-Zustand.
  components/ui/    shadcn/ui. Nicht von Hand umbauen, nur über die shadcn-CLI.
  lib/              Logik: Berechnungen, Datenzugriff, Hilfsfunktionen.
  lib/stock/        Externe Kursdaten (Yahoo/Finnhub), Caches.
  jobs/             Hintergrundjobs (croner).
  generated/        Prisma-Client. Generiert, nie bearbeiten.
```

1. **Seiten und Routen enthalten keine Geschäftslogik.** Sie holen Session und Daten über `lib/`-Funktionen, rufen eine Berechnung auf und rendern bzw. antworten. Was über das Zusammenstecken hinausgeht, gehört nach `lib/`.
2. **Berechnungen sind reine Funktionen ohne I/O** (keine Prisma- oder Netzwerkaufrufe) und haben Unit-Tests. Beispiele: `holdings.ts`, `dcf.ts`, `fx.ts`.
3. **Datenzugriff** (Prisma) liegt in `lib/`-Funktionen und nicht verstreut in Komponenten.
4. Gemeinsam genutzter Code liegt in `lib/` bzw. `components/`, siehe Grundprinzip oben.

## API-Routen ([#17](https://github.com/mr2cef/prsnl_wlth/issues/17))

- Jede Route nutzt den gemeinsamen Handler-Wrapper. Session, Zod-Validierung, Fehlerbehandlung und Serialisierung baut keine Route selbst.
- Request-Daten werden **immer** mit Zod validiert. Typen werden aus dem Schema abgeleitet (`z.infer<typeof Schema>`), nicht doppelt gepflegt.
- Fehlerantwort ist immer `{ error: string, details?: unknown }` mit passendem HTTP-Status. Fehler werden als Fehlerklassen geworfen (`NotFound`, `Forbidden`, `BadRequest`) statt Responses von Hand zu bauen.
- Server-Seiten holen den eingeloggten User über `requireUser()` (leitet sonst auf `/login` um).

## Zugriffsrechte ([#8](https://github.com/mr2cef/prsnl_wlth/issues/8))

- Ob ein User ein Depot lesen oder schreiben darf, prüft **ausschließlich** der zentrale Helper (`getDepotForUser(id, userId, "read" | "write")`). Keine eigenen `OR: [{ ownerId }, { isPublic }, { shares }]`-Abfragen.

## Client-Datenzugriff ([#18](https://github.com/mr2cef/prsnl_wlth/issues/18))

- Komponenten rufen keine rohen `fetch("/api/...")` auf, sondern typisierte Funktionen aus der Client-API-Schicht.
- Polling und Refresh laufen über den gemeinsamen Hook, keine eigenen `setTimeout`/`setInterval`-Konstrukte.

## Geld und Zahlen

- **Gerechnet wird mit `Prisma.Decimal`**, von der Datenbank bis zum Ergebnis. Kein `parseFloat`/`Number()` mitten in einer Geldrechnung.
- **Serialisiert wird einmal, an der Grenze**: Decimal kann weder die RSC-Grenze noch JSON überqueren. Die Umwandlung in String oder Zahl passiert an genau einer Stelle (Serialisierungs-Helper bzw. DTO-Mapper), nicht verteilt über die Seite.
- Angezeigt wird nur über `lib/format.ts` und `formatKpi()`. Fehlende Werte erscheinen als „N/A“, nie als 0 oder leer.
- Wechselkurse: Der aktuelle Wert wird zum aktuellen Kurs umgerechnet, der Einstand zum historischen Kurs (`Transaction.fxRate`). Fehlt ein Kurs, wird der Betrag **nicht** still in Fremdwährung mitaddiert.

## TypeScript

- Kein `any`. Für Unbekanntes `unknown` verwenden und danach eingrenzen.
- Keine Non-Null-Assertions (`!`), wenn sich der Fall sauber prüfen lässt.
- `import type` bzw. `import { type X }` für reine Typen (wird automatisch korrigiert).
- Typen ableiten statt wiederholen: `z.infer`, Prisma-Typen, `ReturnType<…>`.

## React / Next.js

- **Server Components sind der Standard.** `"use client"` nur, wenn State, Effekte oder Browser-APIs nötig sind, und dann so weit unten im Baum wie möglich.
- Hooks nie bedingt aufrufen. Kein synchrones `setState` in `useEffect`. Abgeleitete Werte werden berechnet und nicht in State gespiegelt.
- React Hook Form: `useWatch` statt `form.watch()`.
- Async-Bestätigung in einem AlertDialog über einen normalen `Button`, nicht über `AlertDialogAction` (Radix schließt den Dialog sonst, bevor der Handler fertig ist).
- Komponenten über ~250 Zeilen sind ein Signal zum Aufteilen: Logik nach `lib/`, Teile in eigene Komponenten.

## Prisma

- Optionale Felder bei Upsert/Update bedingt spreaden (`...(x != null && { x })`), weil Prisma `undefined`-Keys als vorhanden behandelt.
- Mehrere zusammengehörige Writes in `prisma.$transaction`.
- Schemaänderungen nur über `npx prisma migrate dev --name <beschreibung>`.

## Benennung

| Was                   | Konvention                                 | Beispiel                         |
| --------------------- | ------------------------------------------ | -------------------------------- |
| Dateien               | kebab-case                                 | `holdings-table.tsx`             |
| Komponenten           | PascalCase                                 | `HoldingsTable`                  |
| Hooks                 | `use…`                                     | `usePolling`                     |
| Funktionen, Variablen | camelCase, Verb für Aktionen               | `computeHoldings`, `fxRate`      |
| Konstanten            | UPPER_SNAKE_CASE nur für echte Konstanten  | `CACHE_TTL_MS`                   |
| Tests                 | `__tests__/<datei>.test.ts` neben dem Code | `lib/__tests__/holdings.test.ts` |

- Code, Bezeichner und Kommentare auf **Englisch**, UI-Texte ebenfalls auf Englisch. Doku (`docs/`, `CLAUDE.md`) auf Deutsch.
- Fachbegriff „Depot“ statt „Portfolio“, überall.

## Kommentare

- Kommentare erklären das **Warum**, nicht das Was. Was der Code tut, soll er selbst zeigen.
- Keine Verweise auf alte Planungsartefakte („Phase 3“, „Decision [03-03]“, Requirement-IDs). Wenn der Grund wichtig ist, steht er direkt im Kommentar.
- `TODO` nur mit Issue-Nummer: `// TODO(#6): …`.

## Tests

- Vitest. Jede reine Berechnung in `lib/` hat Tests, vor allem alles rund um Geld.
- Tests prüfen Verhalten (Eingabe → Ausgabe), nicht Implementierungsdetails.
- Ein Bugfix bringt einen Test mit, der den Bug reproduziert.

## Git

```
main ← feat/v0.2.0 (Sammel-Branch pro Milestone) ← refactor/17-api-wrapper (pro Issue)
```

- **`main` enthält nur fertige Versionen.** Jeder Stand auf `main` ist getaggt und released.
- **Pro Milestone ein Sammel-Branch** `feat/v<version>`, abgezweigt von `main`.
- **Pro Issue ein Branch** vom Sammel-Branch: `refactor/<nr>-kurz`, `fix/<nr>-kurz`, `feat/<nr>-kurz`. Der PR geht in den Sammel-Branch, nicht nach `main`.
- `Closes #<nr>` schließt Issues nur beim Merge nach `main`. Nach dem Merge in den Sammel-Branch wird das Issue deshalb von Hand geschlossen (`gh issue close <nr> --comment "Erledigt in #<pr>, kommt mit v<version>"`).
- **Conventional Commits**: `feat:`, `fix:`, `refactor:`, `style:`, `test:`, `docs:`, `build:`, `chore:`, mit `Refs #<nr>` im Commit-Text.
- Formatierung, Refactoring und Verhaltensänderungen kommen in getrennte Commits.
- **Release**, sobald der Milestone fertig und `npm run check` grün ist:
  1. Version in `package.json` anheben und `CHANGELOG.md` ergänzen (auf dem Sammel-Branch)
  2. PR Sammel-Branch → `main`, mergen
  3. Tag `vX.Y.Z` auf `main`, `gh release create`
