# Depot Manager (prsnl_wlth)

Selbst gehosteter Portfolio-Tracker für eine kleine, vertraute Gruppe von Value-Investoren. Kernidee: sehen, was das Geld relativ zum Einstand wert ist, angereichert mit KPIs (KGV, KBV, DCF), die zeigen, ob eine Aktie wirklich günstig ist. „Depot“ ist der Begriff für Portfolio und wird überall verwendet.

## Stack

Next.js 16 (App Router, RSC) · React 19 · TypeScript · Prisma 7 + SQLite (`better-sqlite3`-Adapter) · Better Auth · shadcn/ui + Tailwind 4 · Recharts · yahoo-finance2 (Finnhub optional) · papaparse · Vitest.

## Befehle

Paketmanager ist **npm**.

```bash
npm install                     # postinstall generiert den Prisma-Client
npx prisma migrate deploy       # bzw. `migrate dev` bei Schemaänderungen
npx tsx scripts/seed-admin.ts   # Admin admin@depot.local / admin1234
npm run dev                     # http://localhost:3000
npm run check                   # typecheck + lint + format:check + test – vor jedem PR
npm run format                  # Prettier
npm run lint:fix
```

## Struktur

- `src/app/(app)/` – eingeloggte Seiten: dashboard, depots, dividends, stocks/[ticker], watchlist; `src/app/admin/`, `src/app/(auth)/`, `src/app/api/`
- `src/components/` – Feature-Komponenten; `src/components/ui/` = shadcn
- `src/lib/holdings.ts`, `performance.ts`, `dcf.ts`, `fx.ts` – Kernlogik
- `src/lib/stock/` – Provider (Yahoo/Finnhub), Cache (SWR-Stil), FX-Cache
- `src/lib/format.ts`, `format-kpi.ts` – alle Zahlenformatierung
- `src/jobs/refresh-stock-cache.ts` – nächtlicher Refresh (croner, via `src/instrumentation.ts`)
- Prisma-Client wird nach `src/generated/prisma/` generiert (nicht Standardpfad, gitignored)

## Architekturentscheidungen

- Transaktionslog ist die einzige Quelle der Wahrheit: Holdings, WACB, P&L und Cash-Saldo werden daraus berechnet. Kein separates Cash-Konto, keine Snapshot-Tabelle, Performance wird on demand aus Transaktionen und PriceCache berechnet.
- `Transaction.ticker`/`quantity` sind nullable (CASH_IN, CASH_OUT, DIVIDEND).
- FX: Nur der aktuelle Wert wird konvertiert. Der historische Einstand nutzt `Transaction.fxRate` zum Handelszeitpunkt. FX-Kurse liegen in `FxRateCache`, getrennt von `PriceCache`.
- Kurse werden nach dem SWR-Prinzip geladen (`getCachedQuoteSWR`): Renders blockieren nie, es gibt ein Skeleton und danach Polling.
- Sichtbarkeit gilt pro Depot (public/private plus Sharing read/write mit einzelnen Usern). Jeder User hat genau eine Watchlist.
- Bulk-/CSV-Import läuft atomar via `prisma.$transaction`. Duplikaterkennung vor dem Schreiben über Datum+Typ+Ticker+Preis+Menge.
- Admin setzt Passwörter nie direkt, sondern erzeugt ein temporäres Passwort plus `mustChangePassword` (Better Auth `additionalFields`).

## Konventionen

**Vor jeder Code-Änderung lesen:** `docs/CONVENTIONS.md` (Code: Schichten, API, Geld/Decimal, React, Benennung, Git) und `docs/STYLE-GUIDE.md` (UI). Das Wichtigste in Kürze:

- Seiten und Routen bleiben dünn, die Logik liegt in `src/lib/` als reine, getestete Funktionen.
- Geld wird mit `Decimal` gerechnet und nur einmal an der Grenze serialisiert. Kein `parseFloat` in Geldrechnungen.
- Kein doppelter Code: Vor neuem Code in `src/lib/` und `src/components/` nach einem passenden Baustein suchen und ihn erweitern. Ein Muster, das zum zweiten Mal auftaucht, wird ein gemeinsamer Helper. Nur zufällig ähnlicher Code bleibt getrennt.
- Vorhandene Bausteine benutzen, nicht nachbauen:
  - API-Route: `apiRoute()` (`src/lib/api/handler.ts`), Fehler mit `notFound()`, `badRequest()`, `conflict()` (`src/lib/api/errors.ts`)
  - Depot-Zugriff: `findDepotForUser()`, `depotAccessWhere()` (`src/lib/depot-access.ts`). Keine eigenen `isPublic`/`shares`-Rechteabfragen
  - Session: `requireUser()`/`requireAdmin()` in Server-Seiten (Redirect), `assertUser()`/`assertAdmin()` in Server-Actions (wirft) (`src/lib/session.ts`)
  - Transaktionen: `TransactionInputSchema`, `toTransactionCreateData()`, `ensureStocks()` (`src/lib/transactions.ts`)
  - Yahoo: `yahoo` aus `src/lib/stock/yahoo-client.ts`, keine neue `YahooFinance`-Instanz
  - Zahlen anzeigen: `src/lib/format.ts`, `formatKpi()`
- `npm run check` muss grün sein. Commits folgen Conventional Commits.

## Rahmenbedingungen

- Nur kostenlose Datenquellen. Börsen weltweit, nicht nur US.
- Läuft auf einem kleinen VPS, deshalb ein leichtgewichtiger Stack.
- Bewusst nicht geplant: Echtzeit-Streaming, native App, Broker-Anbindung, Social Features, Benchmark-/TWR-Vergleich, historische KPI-Charts.

## Arbeitsweise

Kein GSD. Gearbeitet wird in Versionen über GitHub. Die ausführliche Fassung liegt im Claude-Memory unter `conventions.md`.

- **Backlog = GitHub Issues.** Jede Version ist ein Milestone (z. B. `v0.2.0`), Labels sind `bug`, `enhancement`, `tech-debt`, `fx` und `deployment`. Offene Arbeit: `gh issue list --milestone v0.2.0`.
- **Branches:** `main` enthält nur released Versionen. Pro Milestone gibt es einen Sammel-Branch `feat/v<version>`, pro Issue einen Branch davon (`refactor/<nr>-…`). Issue-PRs gehen in den Sammel-Branch, der Sammel-Branch geht erst nach `main`, wenn der Milestone fertig ist.
- **Release:** Jeder Merge nach `main` ist ein Release: Version in `package.json`, `CHANGELOG.md`, Tag `vX.Y.Z`, `gh release create`. Details: `docs/CONVENTIONS.md` → Git.
