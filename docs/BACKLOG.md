# Backlog

Priorisiert von oben nach unten. Erledigtes abhaken und beim nächsten Aufräumen entfernen (Historie steht in Git).

| Prio | Bedeutung |
|------|-----------|
| **P1** | Jetzt, Bugs und Risiken |
| **P2** | Als Nächstes, Features mit Mehrwert |
| **P3** | Aufräumen, technische Schulden |
| **Später** | Bewusst nach hinten geschoben |

---

## P1: Bugs

### B-1 · FX-Konvertierung im Performance-Graph
Bei Depots mit mehreren Währungen ist der Marktwert im Performance-Graph nicht FX-konvertiert (`src/lib/performance.ts:112`, TODO). Holdings und Dashboard konvertieren bereits.
- [ ] Marktwert pro Tag mit dem FX-Kurs des jeweiligen Tages in Depotwährung umrechnen (`FxRateCache`, `src/lib/fx.ts`)
- [ ] Einstand bleibt bei `Transaction.fxRate` zum Handelszeitpunkt (bestehende Entscheidung)
- [ ] Test mit einem gemischten EUR/USD-Depot

**Fertig, wenn:** Der letzte Punkt im Graph stimmt mit dem Gesamtmarktwert in den Holdings überein.

### B-2 · Bedingter Hook-Aufruf im Performance-Chart
`src/components/depot-performance-chart.tsx:96`: `useMemo` wird bedingt aufgerufen (Lint-Fehler `rules-of-hooks`). Das kann zu Render-Crashes führen, wenn sich die Bedingung zwischen zwei Renders ändert.
- [ ] Hook vor jeden frühen Return ziehen

**Fertig, wenn:** Der Lint-Fehler weg ist und der Chart beim Wechsel zwischen leerem und gefülltem Depot nicht crasht.

---

## P2: Features

### F-1 · Watchlist mit Value-Investing-Spalten
Die Watchlist soll vom reinen Kurs-Tracker zum Screening-Werkzeug werden.
- [ ] Schema: `targetPrice` und `notes` auf dem Watchlist-Eintrag, plus Migration
- [ ] Inline-Editing für Zielpreis und Notizen
- [ ] Margin of Safety berechnen: `(targetPrice − price) / targetPrice × 100`, farbig darstellen
- [ ] Sektor, Dividendenrendite und KGV aus den vorhandenen Fundamentaldaten anzeigen
- [ ] Spalten ein- und ausblendbar (Einstellung lokal pro User)

### F-2 · Geteilte Watchlists (read-only)
Watchlists der anderen User ansehen, um Ideen zu finden und Doppelrecherche zu vermeiden.
- [ ] Route `/watchlist/[userId]`, nur lesend
- [ ] User-Auswahl in der Watchlist-Ansicht
- [ ] Privacy-Schalter: Watchlist teilen ja/nein (Default klären)

---

## P3: Aufräumen

### T-1 · Lint auf null bringen
Aktuell 4 Fehler und 5 Warnungen (`npm run lint`). B-2 ist einer davon.
- [ ] `src/lib/actions/admin.ts:43`: `any` durch echte Typen ersetzen
- [ ] `src/components/ticker-search-input.tsx:42`: synchrones `setState` im Effect umbauen
- [ ] `src/components/holdings-table.tsx:13`: ungenutzten Import `formatNumber` entfernen
- [ ] `form.watch()` in `add-transaction-dialog.tsx` und `bulk-transaction-form.tsx` durch `useWatch` ersetzen (React-Compiler-Warnung)

### T-2 · pnpm-Reste entfernen
Das Projekt nutzt npm. Übrig sind `pnpm-lock.yaml`, `pnpm-workspace.yaml` und `enable-pre-post-scripts` in `.npmrc`; npm warnt bei jedem Lauf wegen dieser Option.
- [ ] Die Dateien löschen und die README-Notiz dazu anpassen

### T-3 · Doppelte Holdings-Tests zusammenführen
Es gibt `src/lib/holdings.test.ts` und `src/lib/__tests__/holdings.test.ts`.
- [ ] Zusammenführen nach `src/lib/__tests__/`

---

## Später: Docker-Deployment

Ziel: `git clone` → `docker compose up -d` ist das komplette Deployment, auf einem kleinen VPS. Das Image soll so klein wie möglich sein, und die Daten müssen Neustarts überleben. Die Entscheidungen unten stammen aus der früheren Recherche.

- [ ] `next.config.ts`: `output: "standalone"`
- [ ] Multi-Stage-Dockerfile (deps → builder → runner) auf `node:24-slim`, **nicht Alpine**, weil `better-sqlite3` glibc braucht
- [ ] Der Runner bekommt `.next/standalone`, `.next/static`, `public/`, das Prisma-Schema mit den Migrations und den generierten Client (`src/generated/prisma/`)
- [ ] `prisma` und `dotenv` nach `dependencies` verschieben
- [ ] `scripts/seed-admin.ts` im Builder zu JS kompilieren; den Default-Admin mit `mustChangePassword: true` anlegen
- [ ] `entrypoint.sh` mit `set -e`: erst `prisma migrate deploy`, dann der idempotente Admin-Seed, dann der Server auf :3000
- [ ] `.dockerignore`: `node_modules`, `.next`, `dev.db`, `.env`
- [ ] `src/lib/auth.ts`: `trustedOrigins` aus `BETTER_AUTH_URL` lesen. In dev auf localhost zurückfallen, in prod beim Start abbrechen, wenn die Variable fehlt.
- [ ] `docker-compose.yml` mit Named Volume für SQLite
- [ ] Env-Variablen:
  - `NEXT_PUBLIC_APP_URL` wird beim **Build** eingebacken, also als Build-ARG übergeben
  - `BETTER_AUTH_SECRET` ist Pflicht
  - `FINNHUB_API_KEY` ist optional
- [ ] README: Docker-Abschnitt, Default-Admin und Backup via `docker cp`; `.env.example` aktualisieren

Danach: Healthcheck-Endpoint, TLS über einen Reverse Proxy (Caddy) und automatische DB-Backups.

---

## Bewusst nicht geplant
Echtzeit-Kurse, native App, Broker-Anbindung, Social Features, Benchmark-/TWR-Vergleich, historische KPI-Charts, kostenpflichtige Datenquellen, Kubernetes oder CI/CD.
