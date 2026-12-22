---
paths:
  - "src/**/*.{ts,tsx}"
  - "scripts/**/*.ts"
  - "prisma/**"
---

# Code

## Schichten

- `src/app/`: Seiten und API-Routen. Sie holen Session und Daten über Funktionen aus `src/lib/`, rufen eine Berechnung auf und rendern oder antworten. Geschäftslogik gehört nach `src/lib/`.
- Berechnungen in `src/lib/` sind reine Funktionen ohne Prisma- oder Netzwerkaufrufe und haben Tests (Vorbild: `holdings.ts`, `valuation.ts`, `dcf.ts`).
- Prisma-Abfragen liegen in `src/lib/`, nicht in Komponenten.
- `src/components/ui/` ist shadcn: nur über die shadcn-CLI ändern. Ungenutzte Komponenten von Hand löschen (die CLI kann nicht entfernen). `src/generated/` ist generiert: nie bearbeiten.

## Kein doppelter Code

- Vor neuem Code in `src/lib/` und `src/components/` nach einem passenden Baustein suchen und ihn erweitern, statt daneben neu zu schreiben. Die Liste der Bausteine steht in `CLAUDE.md`.
- Taucht ein Muster zum zweiten Mal auf, beide Stellen zu einem Helper, Wrapper, Schema oder einer Komponente zusammenführen und in die Bausteinliste in `CLAUDE.md` eintragen.
- Nur zusammenführen, was dasselbe bedeutet. Zufällig ähnlicher Code bleibt getrennt. Die Abstraktion muss den Code einfacher machen, nicht nur kürzer.

## Geld und Zahlen

- Geldbeträge mit `Prisma.Decimal` rechnen, von der Datenbank bis zum Ergebnis. Kein `parseFloat`/`Number()` mitten in einer Geldrechnung.
- Reine Anzeigepfade (Charts, Sparklines) lesen Kurse ebenfalls als Decimal und wandeln erst am Rand in `number`. Ein eigener Lesepfad ohne Decimal (Raw-SQL mit REAL) lohnt sich erst, wenn ein Request mehr als ~10.000 Kurszeilen liest. Seit dem Cache des Performance-Verlaufs tut das keiner mehr; eine Tabelle mit 40 Sparklines kostet ~5 ms (Messung #93).
- Decimal an genau einer Stelle serialisieren (Helper oder DTO-Mapper an der RSC- bzw. JSON-Grenze). Prisma-Decimal wird in JSON zum String.
- Fremdwährung: aktueller Wert zum aktuellen Kurs, Einstand zum historischen `Transaction.fxRate`. Fehlt ein Kurs, den Betrag nicht unkonvertiert mitaddieren.

## TypeScript

- Kein `any`: `unknown` verwenden und eingrenzen. Keine Non-Null-Assertion (`!`), wenn sich der Fall prüfen lässt.
- Typen ableiten statt wiederholen: `z.infer`, Prisma-Typen, `ReturnType<…>`.

## Prisma

- Optionale Felder bei Update/Upsert bedingt spreaden (`...(x != null && { x })`), weil Prisma `undefined`-Keys mitschreibt.
- Zusammengehörige Writes in `prisma.$transaction`.
- Schemaänderungen nur über `npx prisma migrate dev --name <beschreibung>`, danach `npx prisma generate`.

## Benennung und Kommentare

- Dateien kebab-case, Komponenten PascalCase, Hooks `use…`, Funktionen camelCase mit Verb, `UPPER_SNAKE_CASE` nur für echte Konstanten.
- Code, Bezeichner, Kommentare und UI-Texte auf Englisch. Fachbegriff „Depot“, nie „Portfolio“.
- Kommentare erklären das Warum. Keine Verweise auf Planungsartefakte („Phase 3“, „Decision [03-03]“).
- `TODO` nur mit Issue-Nummer: `// TODO(#6): …`.
- `eslint-disable` nur mit Begründung im selben Kommentar.

## Tests

- Vitest, Dateien unter `__tests__/<datei>.test.ts` neben dem Code.
- Jede reine Berechnung in `src/lib/` hat Tests, besonders alles mit Geld. Tests prüfen Eingabe → Ausgabe, nicht Implementierungsdetails.
- Ein Bugfix bringt einen Test mit, der den Bug reproduziert.
