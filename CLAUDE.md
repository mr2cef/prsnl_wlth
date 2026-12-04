# Depot Manager (prsnl_wlth)

Selbst gehosteter Portfolio-Tracker für eine kleine, vertraute Gruppe von Value-Investoren. Kernidee: sehen, was das Geld relativ zum Einstand wert ist, angereichert mit KPIs (KGV, KBV, DCF), die zeigen, ob eine Aktie wirklich günstig ist. „Depot“ ist der Begriff für Portfolio und wird überall verwendet.

## Stack

Next.js 16 (App Router, RSC) · React 19 · TypeScript · Prisma 7 + SQLite (`better-sqlite3`-Adapter) · Better Auth · shadcn/ui + Tailwind 4 · Recharts · yahoo-finance2 (Finnhub optional) · papaparse · Vitest.

## Befehle

Paketmanager ist **npm** (`pnpm-lock.yaml` ist ein Überbleibsel).

```bash
npm install                     # postinstall generiert den Prisma-Client
npx prisma migrate deploy       # bzw. `migrate dev` bei Schemaänderungen
npx tsx scripts/seed-admin.ts   # Admin admin@depot.local / admin1234
npm run dev                     # http://localhost:3000
npm test                        # vitest run
npm run lint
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

## Konventionen (Details: `docs/CONVENTIONS.md`, `docs/STYLE-GUIDE.md`)

- **Alle Finanzzahlen mit `tabular-nums`** (nicht `font-[tabular-nums]`).
- Formatieren nur über `src/lib/format.ts` bzw. `formatKpi()`. Fehlende Daten werden als „N/A“ angezeigt, nie als 0 oder leer.
- Prisma-`Decimal` kann die RSC-Grenze nicht passieren: Auf dem Server `.toNumber()` aufrufen, im Client kommen Strings an, also `Number(...)` verwenden.
- Bei Prisma-Upserts mit optionalen Werten bedingt spreaden (`...(x != null && { x })`), weil Prisma `undefined`-Keys als vorhanden behandelt.
- Async-Bestätigungen in AlertDialogs über einen normalen `Button` statt `AlertDialogAction`, weil Radix sonst vor dem Ende des Handlers schließt.
- Gewinn `text-green-500`/`text-emerald-500`, Verlust `text-red-500`. Nur Dark Mode, Layout mobile-first ab 375px.
- Diese Regeln werden mit dem Refactoring in v0.2.0 überarbeitet.

## Rahmenbedingungen

- Nur kostenlose Datenquellen. Börsen weltweit, nicht nur US.
- Läuft auf einem kleinen VPS, deshalb ein leichtgewichtiger Stack.
- Bewusst nicht geplant: Echtzeit-Streaming, native App, Broker-Anbindung, Social Features, Benchmark-/TWR-Vergleich, historische KPI-Charts.

## Arbeitsweise

Kein GSD. Gearbeitet wird in Versionen über GitHub. Die ausführliche Fassung liegt im Claude-Memory unter `conventions.md`.

- **Backlog = GitHub Issues.** Jede Version ist ein Milestone (z. B. `v0.2.0`), Labels sind `bug`, `enhancement`, `tech-debt`, `fx` und `deployment`. Offene Arbeit: `gh issue list --milestone v0.2.0`.
- **Pro Issue ein Branch** (`fix/<nr>-…`, `refactor/<nr>-…`, `feat/<nr>-…`), PR nach `main` mit `Closes #<nr>`.
- **Release:** Version in `package.json` anheben, `CHANGELOG.md` ergänzen, Tag `vX.Y.Z` setzen, `gh release create`.
