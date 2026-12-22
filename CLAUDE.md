# Depot Manager (prsnl_wlth)

Selbst gehosteter Portfolio-Tracker für eine kleine Gruppe von Value-Investoren: Depotwert relativ zum Einstand, dazu KPIs (KGV, KBV, DCF). „Depot“ ist der Fachbegriff für Portfolio, überall.

## Befehle

```bash
npm install                       # postinstall generiert den Prisma-Client
npm run dev                       # http://localhost:3000
npm run check                     # typecheck + lint + format:check + knip + test
npx vitest run src/lib/__tests__/holdings.test.ts   # einzelne Testdatei
npm run lint:fix && npm run format
npx prisma migrate dev --name <beschreibung> && npx prisma generate   # Schemaänderung
npx tsx scripts/seed-admin.ts     # Admin admin@depot.local / admin1234 (muss beim ersten Login geändert werden)
docker compose up -d --build      # Produktions-Image lokal (Dockerfile, docker/entrypoint.sh)
npx tsx scripts/perf-seed.ts      # Lasttest-DB perf.db (am Tag der Messung neu anlegen)
NODE_OPTIONS="--max-old-space-size=512 --expose-gc" npx tsx scripts/perf-bench.ts   # Zeit, Heap, Event-Loop-Blockade je Pfad
```

Ein Stop-Hook führt `npm run check` aus, wenn Code geändert wurde. Ein PostToolUse-Hook formatiert jede bearbeitete Datei mit Prettier.

## Regeln

Coding-Regeln stehen in `.claude/rules/` und werden passend zum bearbeiteten Pfad geladen: `code.md` (alles in `src/`), `server.md` (Seiten, Routen, Actions), `react.md` (Komponenten und UI). Design: `docs/design/reference.html` (Referenz), `docs/STYLE-GUIDE.md` (Tokens, Bausteine).

Vorhandene Bausteine benutzen, nicht nachbauen. Neue gemeinsame Bausteine hier eintragen:

- API-Route: `apiRoute()` (`src/lib/api/handler.ts`), Fehler `notFound()`, `badRequest()`, `conflict()`, `tooManyRequests()`, `unavailable()` (`src/lib/api/errors.ts`)
- Request-Schemas für Params, Query und Body, geteilt von Route und Client (`src/lib/api/schemas.ts`)
- Depot-Zugriff: `findDepotForUser()`, `depotAccessWhere()` (`src/lib/depot-access.ts`)
- Erster Admin: `ensureAdmin()` (`src/lib/initial-admin.ts`), genutzt vom Seed-Skript und beim Serverstart in Produktion (`prepareProduction()`, `src/lib/startup.ts`)
- Session: `requireUser()`/`requireAdmin()` in Seiten, `assertUser()`/`assertAdmin()` in Server-Actions (`src/lib/session.ts`)
- Transaktionen: `TransactionInputSchema`, `toTransactionsCreateData()` (mit Kurs des Handelstags), `tradeDayFxRates()`, nach jedem Schreiben `reconcileFxRates()` (Depotwährung kann sich währenddessen ändern), Währungswechsel `setDepotCurrency()`, `ensureStocks()` (`src/lib/transactions.ts`)
- Yahoo: `yahoo` aus `src/lib/stock/yahoo-client.ts`, keine neue `YahooFinance`-Instanz; Teile der Zusammenfassung (Fundamentaldaten, Termine) über `loadQuoteSummary()` (`src/lib/stock/quote-summary.ts`)
- Offene Positionen über alle eigenen Depots: `loadOwnedHoldings()` (`src/lib/owned-holdings.ts`); Dividendenkalender: `loadDividendRows()` (`src/lib/dividends.ts`)
- Kurse und Fundamentaldaten: `getCachedQuotesSWR(tickers)` in Seiten (blockiert nie, eine Abfrage für alle Ticker), `getCachedQuote()`/`getCachedFundamentals()` wo auf frische Daten gewartet wird (`src/lib/stock/service.ts`); Cache lesen: `readCachedQuote()`/`readCachedQuotes()`, `readCachedFundamentals()` (`src/lib/stock/cache.ts`)
- Aktueller FX-Kurs: `getCachedFxRate()`, `getOldestFxTimestamp()`, `refreshFxRate()` (`src/lib/stock/fx-rate.ts`)
- Kursdaten nachladen: `refreshLater()` nach der Antwort (eine Warteschlange, je Ticker höchstens alle 6 h), `refreshTickersNow()` sofort (`src/lib/stock/service.ts`); Depot sofort aktualisieren: `refreshDepotNow()` (`src/lib/depot-refresh.ts`), begrenzt pro User mit `claimRefresh()`/`releaseRefresh()` (`src/lib/refresh-limit.ts`)
- Kurshistorie: `getPriceHistory()`, `backfillPrices()` (`src/lib/stock/price-history.ts`); FX-Historie: `getFxSeries()`, `rateOnOrBefore()`, `loadTradeDayRates()` (`src/lib/stock/fx-history.ts`)
- Depot-Bewertung: `loadDepotValuation()` (`src/lib/depot-valuation.ts`) lädt und bewertet, `valueTransactions()` bewertet vorhandene Transaktionen (auch nur die eines Tickers), `valueDepot()` und `toHoldingDto()` (`src/lib/valuation.ts`), Cash/Einstand über `applyCashFlow()`/`computeCashFlows()` (`src/lib/holdings.ts`)
- Kennzahlen eines Zeitraums (Rendite, CAGR): `depotKpis()` (`src/lib/depot-kpis.ts`)
- Summen je Währung fürs Dashboard: `summarizeByCurrency()` (`src/lib/depot-summary.ts`)
- Aktien in Tabellen (Kennzahlen + Sparkline): `loadStockRows()` (`src/lib/stock/stock-rows.ts`); Aktienseite: `loadStockPage()` (`src/lib/stock/stock-page.ts`)
- Gruppieren: `Map.groupBy()` (nur auf dem Server, ältere Browser kennen es nicht); Element in Set an/aus: `toggled()` (`src/lib/utils.ts`)
- Performance-Verlauf: `loadPerformanceTimeline()` (`src/lib/performance.ts`) mit Cache in `DepotSnapshot` (`src/lib/depot-snapshot.ts`, gültig bis `firstChangedDay()` der `timelineBasis()`), `convertPrices()` und `replayTimeline()` (`src/lib/performance-timeline.ts`) rechnen rein. Wer Kurse oder FX-Kurse vergangener Tage schreibt, ruft `discardSnapshots()` auf
- Yahoo-Beträge in Berichtswährung (USD bei Shell in London): `inListingCurrency()` (`src/lib/stock/listing-currency.ts`), angewendet in `yahoo-provider.ts`. Alles in `FundamentalsCache` steht in der Börsenwährung
- Yahoo-Kurse in Pence u. ä.: `toMajorUnit()`, `majorCurrency()` (`src/lib/stock/minor-unit.ts`) an jeder Stelle, an der Yahoo-Daten hereinkommen
- Zeiträume für Charts: `RANGE_PRESETS`, `presetRange()`, `filterByRange()` (`src/lib/chart-range.ts`)
- API aus Client-Komponenten: `api.<bereich>.<aktion>()`, `ApiError`, `errorMessage()`, `toastError()` für Fehler ohne eigene Anzeige, `pollUntil()` (`src/lib/api-client.ts`); Daten im Client nachladen: `useLoad()` mit `SEARCH_DEBOUNCE_MS` für Suchen (`src/lib/use-load.ts`); Änderung per Button mit Fehler und Busy-Zustand: `useAction()` (`src/lib/use-action.ts`), manueller Refresh mit Serverlimit (429 mit Wartezeit): `useLimitedRefresh()` (`src/lib/use-limited-refresh.ts`), Formulare mit Ergebnis über `useActionState`; Dialog offen halten, solange der Inhalt arbeitet: `useBusyGuard()` (`src/lib/use-busy-guard.ts`)
- Transaktionsformular: `TransactionFormSchema`, `transactionFields()`, `emptyTransactionForm()`, `toTransactionPayload()`, `withThousandSeparators()` (`src/lib/transaction-form.ts`), Typ-Auswahl `TransactionTypeSelect`
- CSV-Import und -Export: `previewCsvRows()`, `importablePayloads()`, `transactionsToCsv()` (`src/lib/csv-import.ts`)
- DCF: `buildDcfDraft()`, `toDcfInputs()`, `valueWithDcf()`, `computeSensitivity()` (`src/lib/dcf.ts`)
- UI: `SidebarShell`, `PageHeader`, `SectionHeader`, `GroupLabel`, `KpiGrid`/`KpiGridSkeleton`, Ladeanzeigen in `loading.tsx` je Seite aus `TableSkeleton`/`DepotGridSkeleton` (`src/components/page-skeletons.tsx`), `Money`, `Percent`, `Tag`, `DepotVisibility`, `SegmentedControl`, `SearchDropdown` (Ergebnisse unter einem Suchfeld), `AppLink` (jeder interne Link, ohne Prefetch; `next/link` sperrt ESLint), `TickerLink` (Ticker in Tabellen), `Sparkline`, `EmptyState`, Watchlist-Tags `TagBadge`/`TagEditor`/`TagFilter`, `TempPasswordField`, `DualCurrencyValue` (Depot- und Börsenwährung), Depot-Formularfelder `DepotFields`/`depotFieldValues()`, `FormError`/`FormSuccess`/`FormWarning`, Charts über `chart-theme.tsx` (`AXIS_PROPS`, `GRID_PROPS`, `TOOLTIP_STYLE`, `CHART_COLORS`, `ChartPanel`, `ChartLegend`). Übersicht und Aussehen: `docs/STYLE-GUIDE.md`, `docs/design/reference.html`
- App-Name und Farbe für Titel, Manifest und Browserleiste: `APP_NAME`, `APP_SHORT_NAME`, `APP_THEME_COLOR` (`src/lib/app-meta.ts`)
- Als App installieren (PWA): `useInstallApp()` (`src/lib/use-install-app.ts`), Eintrag „Install app“ in `AppShell`, iPhone-Anleitung `IosInstallDialog`. Manifest `src/app/manifest.ts`, Service Worker `public/sw.js` (cacht nur `offline.html`, nie Depotdaten), Icons aus `scripts/generate-icons.sh`
- Zahlen anzeigen: `formatNumber()`, `formatCompact()`, `formatCurrency(v, cur, { compact, signed })`, `formatAmount()`, `formatPercent()`, `formatQuantity()`, `formatDate()`, `formatUnvalued()` (Teilsumme kennzeichnen: „excl. AAPL“ / „AAPL at cost“), `gainLossClass()`, `priceChange()` (`src/lib/format.ts`), `formatKpi()`, `formatYield()` (`src/lib/format-kpi.ts`)

## Architekturentscheidungen

- Das Transaktionslog ist die einzige Quelle der Wahrheit. Holdings, WACB, P&L und Cash werden daraus berechnet. Kein Cash-Konto. `DepotSnapshot` ist nur ein Cache des Performance-Verlaufs: Ein Tag gilt, solange der Fingerabdruck aus Depotwährung und Transaktionen bis zu diesem Tag passt, und darf jederzeit gelöscht werden.
- `Transaction.ticker`/`quantity` sind nullable (CASH_IN, CASH_OUT, DIVIDEND).
- FX: aktueller Wert zum aktuellen Kurs (`FxRateCache`), Einstand, Cash und Dividenden zum `Transaction.fxRate` des Handelstags (Tageskurse in `FxRateHistory`). Jeder Schreibpfad setzt `fxRate`; ohne Kurs wird nicht gespeichert (503). Ein Wechsel der Depotwährung rechnet alle `fxRate` neu. Keine interaktiven `$transaction(async tx => …)`: Der SQLite-Adapter sperrt nur `BEGIN`, Abfragen anderer Requests landen sonst in der offenen Transaktion. Bestandsdaten: `npx tsx scripts/backfill-fx-rates.ts`.
- Einstand je Position (`avgCost`) steht in der bezahlten Währung (`costCurrency`), nicht in der Börsenwährung. P&L in Börsenwährung gibt es nur, wenn auch in ihr gekauft wurde.
- Kurse nach SWR (`getCachedQuotesSWR`): Renders blockieren nie, Skeleton und danach Polling.
- Sichtbarkeit pro Depot: public/private plus Freigabe read/write an einzelne User. Jeder User hat genau eine Watchlist.
- Bulk-/CSV-Import atomar in `prisma.$transaction`, Duplikate vorher über Datum+Typ+Ticker+Preis+Menge erkennen.
- Admins setzen keine Passwörter, sondern ein temporäres Passwort plus `mustChangePassword`.

## Stolperfallen

- Der Prisma-Client wird nach `src/generated/prisma/` generiert (gitignored). Fehlt er oder hat sich das Schema geändert (auch nach einem Pull), `npx prisma generate`: Prisma 7 macht das bei `migrate dev` nicht mehr.
- npm 12 führt Install-Skripte nur für Pakete in `allowScripts` (`package.json`) aus. Neue Pakete mit nativem Build dort eintragen. Nach einem Node-Update `npm rebuild better-sqlite3`.
- Prisma-`Decimal` wird in JSON zum String, `BigInt` braucht einen Replacer (erledigt `apiRoute`).
- Die CSP (`contentSecurityPolicy()` in `src/lib/csp.ts`, gesetzt in `src/proxy.ts`) erlaubt Skripte nur mit Nonce und alles andere nur vom eigenen Origin. Inline-Handler (`onclick="…"`), fremde Skripte, Bilder oder Fonts scheitern still im Browser: Quelle in der CSP freigeben oder lokal ausliefern. Eigene Inline-Skripte vermeiden; die Nonce nie als Prop an Client-Komponenten geben (landet lesbar im RSC-Payload).

## Rahmenbedingungen

- Nur kostenlose Datenquellen. Börsen weltweit, nicht nur US.
- Läuft auf einem kleinen VPS, deshalb ein leichtgewichtiger Stack.
- Bewusst nicht geplant: Echtzeit-Streaming, native App, Broker-Anbindung, Social Features, Benchmark-/TWR-Vergleich, historische KPI-Charts.

## Arbeitsweise

- Backlog sind GitHub Issues, jede Version ist ein Milestone (`gh issue list --milestone v0.2.0`). Labels: `bug`, `enhancement`, `tech-debt`, `fx`, `deployment`.
- `main` enthält nur released Versionen. Pro Milestone ein Sammel-Branch `feat/v<version>`, pro Issue ein Branch davon. Issue-PRs gehen in den Sammel-Branch. Ablauf: Skill `/issue <nr>`.
- Jeder Merge nach `main` ist ein Release: nur über `/release <version>` und nur auf Anweisung.
- Sicherheit: Dependabot (`.github/dependabot.yml`) öffnet wöchentlich gruppierte PRs gegen `main`. Vor dem Merge auf den aktuellen Sammel-Branch umstellen (`gh pr edit <nr> --base feat/v<version>`). Dazu laufen Dependabot-Alerts, Secret Scanning und Push Protection (Repo-Einstellungen).
- CI (`.github/workflows/`): `Check` führt `npm audit --omit=dev --audit-level=high` und `npm run check` für jeden PR aus, `CodeQL` analysiert TypeScript und Workflows (PRs, `main`, `feat/v*`, wöchentlich), `Image` baut das Docker-Image für amd64 und arm64 bei jedem PR und auf `main` (Cache) und pusht es beim Release-Tag nach `ghcr.io/mr2cef/prsnl_wlth`. Die CI deployt nicht: Der Server zieht neue Images selbst, Serverdetails gehören nicht ins Repo.
