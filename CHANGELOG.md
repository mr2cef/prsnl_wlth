# Changelog

Alle nennenswerten Änderungen pro Version. Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach [SemVer](https://semver.org/lang/de/).

## [Unreleased]

## [0.7.0] - 2026-12-23

Sicherer, schneller und mit richtigen Kennzahlen bei Aktien in Fremdwährung (#83, #85, #90, #116).

### Upgrade

Mit Docker (ab v0.5.0): neues Image ziehen und neu starten. `.env` und `docker-compose.yml` bleiben, wie sie sind.

```bash
docker compose stop
docker compose cp app:/data/depot.db ./depot-backup.db   # Sicherung
docker compose pull && docker compose up -d
```

- Wer mit `DEPOT_VERSION` eine Version festhält, stellt sie in der `.env` auf `0.7.0`
- Die Datenbank wird beim Start automatisch angepasst. Transaktionen, Depots und Benutzer bleiben unverändert, Anmeldungen bleiben gültig
- KBV, EV/EBITDA und DCF werden je Aktie beim nächsten Aufruf im Hintergrund neu geladen; bis dahin stehen noch die alten Werte da
- Eigene DCF-Eingaben behalten den gespeicherten Cashflow. Bei Aktien, die in einer anderen Währung berichten (z. B. Shell in London), prüfen oder „Reset to API data“ klicken; das setzt alle eigenen Eingaben der Aktie zurück
- Empfohlen hinter einem Reverse Proxy: `TRUSTED_PROXIES` in der `.env` setzen, damit das Login-Limit die echte Client-Adresse nimmt (siehe README, „Configuration“)
- Die neue Content-Security-Policy blockiert fremde Skripte und das Einbetten in andere Seiten. Betrifft nur, wer die App in einem iframe zeigt oder wessen Proxy Skripte einfügt
- Ohne Docker: Node.js 24 oder neuer, `npm install`, `npx prisma migrate deploy`, `npm run build`, neu starten

### Hinzugefügt

- Ladeanzeigen für jeden Bereich, Seitenwechsel reagieren sofort (#112)
- Content-Security-Policy und weitere Sicherheits-Header (#103)
- Nach 10 fehlgeschlagenen Anmeldungen ist eine E-Mail-Adresse für die IP 15 Minuten gesperrt; `TRUSTED_PROXIES` für den Betrieb hinter einem Reverse Proxy (#100, #105)
- Automatische Sicherheitsprüfungen: Dependabot, `npm audit` und CodeQL in der CI, Basisimage per Digest festgelegt (#98)
- Reproduzierbare Lastmessung mit eigener Test-Datenbank (#96)

### Behoben

- KBV, EV/EBITDA und DCF mischten Pence und Pfund oder Berichts- und Börsenwährung (KBV von Vodafone 81 statt 0,69) (#117)
- Einstand einer Auslandsaktie steht in der bezahlten Währung; kein erfundener Gewinn in Börsenwährung mehr. Werte in Depotwährung waren richtig (#117)
- Mit einem temporären Passwort ist nur noch der Passwortwechsel möglich, auch über die API (#100)
- Dividenden lassen sich je Benutzer nur alle 15 Minuten neu laden (#100)
- Dividendenkalender zeigt Bruchteile von Aktien (#113)

### Geändert

- Der Performance-Verlauf wird je Depot gespeichert und nur fortgeschrieben (#99); Zeiträume über ein Jahr zeigen einen Punkt pro Woche (#101)
- Weniger Datenbankabfragen für viele Kurse, keine doppelten Requests und kein Vorausladen von Seiten (#102, #104)
- Next.js 16.5, React 19.3, better-auth 1.7, recharts 3, yahoo-finance2 4 und weitere Abhängigkeiten aktualisiert (#97, #106, #108, #110, #111)
- Node.js 24 ist Voraussetzung für den Betrieb ohne Docker (#108)
- Code aufgeräumt, mehr Tests (#107, #113, #114, #115)

### Bekannte Probleme

- DCF: Bei mehreren Aktiengattungen (z. B. Novo Nordisk) ist der Wert je Aktie zu hoch (#118)

## [0.6.0] - 2026-12-18

Als App installierbar und deutlich schneller beim Performance-Graphen (#77, #87).

### Hinzugefügt

- Die App lässt sich als App installieren (PWA): Manifest, eigenes Icon (Kurslinie), Offline-Seite und „Install app“ in der Seitenleiste; Chrome/Android öffnen den Installationsdialog, iPhone/iPad zeigen eine Anleitung. Der Service Worker cacht nur die Offline-Seite, nie Depotdaten (#86)

### Behoben

- Der Performance-Graph blockierte auf kleinen Servern den Event-Loop minutenlang und brachte den Prozess ans Heap-Limit: Kurse werden ohne quadratische Schleife und einmal pro Währung und Tag umgerechnet (2,5 s → 0,55 s bei 63.000 Tageskursen) (#88)
- Ticker mit kürzerer Historie als das Depot werden nicht mehr bei jedem Aufruf neu von Yahoo geladen (#88)
- Aktienseiten werden aus Positions- und Watchlist-Tabelle nicht mehr im Voraus geladen (#88)

### Geändert

- Docker-Image: `tini` als Init, Healthcheck per `curl` statt eines Node-Prozesses je Check (#88)

## [0.5.0] - 2026-12-18

Deployment per Docker: ein Image für amd64 und arm64, gebaut und geprüft in GitHub Actions (#15, #68).

### Hinzugefügt

- Docker-Image `ghcr.io/mr2cef/prsnl_wlth` für `linux/amd64` und `linux/arm64` und `docker-compose.yml`: Migrationen beim Start, Datenbank im Volume, Healthcheck, läuft ohne Root (#71)
- Beim ersten Start auf leerer Datenbank wird ein Admin mit Zufallspasswort angelegt (einmal im Log, muss beim ersten Login geändert werden) (#71)
- `GET /api/health` prüft die Datenbank (#71)
- CI: `npm run check` für jeden PR; Image-Build mit Rauchtest auf beiden Architekturen; Release-Tags veröffentlichen das Image (#72, #75)

### Geändert

- Ohne `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` oder `DATABASE_URL` startet der Server in Produktion nicht (#71)
- `NEXT_PUBLIC_APP_URL` entfällt; Logins werden nur von `BETTER_AUTH_URL` angenommen (#71)
- Seed-Skript nutzt das Passwort-Hashing von better-auth; der Admin muss das Passwort beim ersten Login ändern, `--reset` beendet seine Sessions (#71)
- README neu gegliedert, Docker als Hauptweg (#74)

### Upgrade

- `NEXT_PUBLIC_APP_URL` kann aus der `.env` entfernt werden; `BETTER_AUTH_URL` muss die Adresse sein, die im Browser geöffnet wird

## [0.4.0] - 2026-12-18

Fremdwährungen richtig rechnen (#1, #3–#6) und Aufräumen des Codes (#43).

### Hinzugefügt

- Tageskurse für Währungen (`FxRateHistory`): jede Transaktion speichert den Kurs ihres Handelstags; ohne Kurs wird nicht gespeichert (#39)
- Knopf „Refresh“ auf der Depotseite lädt Kurse, Kennzahlen und FX-Kurse sofort, höchstens alle 15 Minuten pro Depot (#60)
- Summen ohne aktuellen Kurs sagen es an der Zahl: „excl. AAPL“ bzw. „AAPL at cost“ (#61)
- CSV-Export der Transaktionen, geschützt gegen Formel-Injection in Tabellenprogrammen (#66)

### Geändert

- Aktienseite bewertet Positionen wie die Depotseite, mit Dividenden und umgerechnetem P&L (#61)
- Wechsel der Depotwährung ohne interaktive Datenbank-Transaktion, Kurse werden danach abgeglichen (#61)
- Finnhub-Fallback und `FINNHUB_API_KEY` entfernt, Kursdaten nur über Yahoo (#54, #55, #56)
- Gemeinsame Bausteine statt doppeltem Code: Seiten rechnen in `src/lib`, `useLoad()`, `useAction()`, `useBusyGuard()`, `SearchDropdown`, ein Passwort-Dialog, gemeinsame Depot-Felder, aufgeteilte Dialoge für Transaktionen, CSV und Watchlist (#48, #50–#52, #57, #58, #62–#66)

### Behoben

- Cash, Einstand und Dividenden in Fremdwährung wurden mit Kurs 1 bzw. dem heutigen Kurs gerechnet (#1, #3, #4)
- Fehlender FX-Kurs wurde still als Depotwährung addiert (#5)
- Performance-Graph rechnete den Marktwert nicht in die Depotwährung um; London-Kurse in Pence wurden als Pfund gezählt (#6, #47)
- Performance-Graph verwarf Tage ohne Kurs (#40, #44) und fiel bei der Zeitraumwahl still auf „All“ zurück (#41, #45)
- Kennzahlen fehlten nach einem CSV-Import (#59, #60)
- Die Pflicht zum Passwortwechsel ließ sich ohne Wechsel aufheben, und der Pflichtdialog kam nach dem Wechsel zurück (#49, #53)
- Dialoge ließen sich während des Speicherns schließen, was Fehler verschluckte und Doppelbuchungen erlaubte (#63–#66)
- Suchergebnisse ließen sich nicht per Tastatur wählen, Suchfehler wurden nicht angezeigt (#62)

### Upgrade

- `npx prisma migrate deploy` (Tabelle `FxRateHistory`, Pence-Kurse im Cache korrigiert)
- `npx tsx scripts/backfill-fx-rates.ts` setzt den Kurs des Handelstags für bestehende Transaktionen
- `FINNHUB_API_KEY` kann aus der `.env` entfernt werden

### Bekannte Probleme

- Zertifikate ohne Yahoo-Kurs werden im Performance-Graph zum Kaufpreis geführt, auf der Depotseite weggelassen (#42)

## [0.3.0] - 2026-12-04

Einheitliches Frontend nach einer Design-Referenz (#34, #35).

### Hinzugefügt

- `docs/design/reference.html`: alle UI-Bausteine in den echten Tokens, dunkel und hell
- Gemeinsame Bausteine `SidebarShell`, `Tag`, `SegmentedControl`, `Sparkline`, `EmptyState`, `KpiGridSkeleton`, Chart-Theme mit `ChartPanel` und `ChartLegend`, `formatDate()`, `formatQuantity()`, `formatCompact()`

### Geändert

- Neue Tokens: warme neutrale Grautöne, ein Ocker-Akzent nur für aktive Navigation, Fokus und Chart-Linie; Grün/Rot nur für Gewinn und Verlust
- Schrift IBM Plex Sans und Mono statt Inter, Radien 6/4 px, Haarlinien statt Schatten
- KPIs als eine Leiste, Tabellen ohne Karte, Zahlen rechtsbündig, Summenzeile in den Holdings
- Beträge in Tabellen und KPIs mit voller Genauigkeit statt gekürzt; Gewinne mit „+“; Transaktionspreise mit gespeicherten Nachkommastellen; Datum überall „04 Dec 2026“
- Beschriftungen in Satzschreibung

### Behoben

- Chart-Farben waren ungültig (`hsl()` um oklch-Tokens)
- Cash stand in der Holdings-Tabelle in der Kurs-Spalte; die Depotsumme war unformatiert
- CAGR wurde aus Zeiträumen unter einem Jahr hochgerechnet
- Watchlist- und Dividendenbeträge umgingen die Formatierung
- „Watching“ war per Tastatur nicht erreichbar
- Gerundete Nullwerte zeigten „-0.00“

### Bekannte Probleme

- Der Performance-Verlauf rechnet Fremdwährungen nicht um, daher weichen Depotseite und Dashboard voneinander ab (#1, #3–#6)

## [0.2.0] - 2026-12-04

Refactoring und Coding-Standards: gemeinsame Bausteine statt doppelter Code, keine neuen Features. `src/` ohne Tests 11.186 → 10.737 Zeilen, Tests 165 → 212.

### Geändert

- API-Routen laufen über `apiRoute()` mit Zod-Schemas, gemeinsamen Fehlern und Depot-Zugriffsprüfung (#26)
- Eine Depot-Bewertung für Depotseite und Dashboard (`valueDepot`, `loadDepotValuation`); beide zeigen jetzt denselben Wert (#28)
- Client-Komponenten nutzen einen typisierten API-Client statt `fetch`; ein gemeinsames Transaktionsformular für Dialog, Bulk-Erfassung und CSV-Import (#29)
- UI-Bausteine `PageHeader`, `KpiGrid`, `Money`, `Percent`, `FormError` u. a.; ein Grünton für Gewinne (#30)
- Große Komponenten aufgeteilt, Logik mit Tests nach `src/lib/` (DCF, CSV-Import, Transaktionsfelder) (#31)
- Toter Code und ungenutzte Abhängigkeiten entfernt, `knip` läuft in `npm run check` (#32)
- Claude-Code-Setup: Regeln, Hooks, Skills (#27)

### Behoben

- Cash-Saldo bei Depots ohne Einzahlungen war negativ; Dividenden gingen in der Bewertung verloren (#28)
- Watchlist stürzte beim Hinzufügen einer Aktie ab (Kennzahlen als Text) (#29)
- „12,50“ wurde im CSV-Import und im Bulk-Formular als 1250 gelesen (#29, #31)
- DCF-Sensitivitätstabelle bei Zinssätzen unter 2 % und negativem Wachstum (#31)
- Fehlender FX-Kurs: Beträge werden nicht mehr unkonvertiert addiert, P&L und Cash zeigen dann N/A statt falscher Werte (#33)
- Depotwährung wird in Großbuchstaben gespeichert; Leser sehen kein Bearbeiten/Löschen mehr (#33)

### Hinzugefügt

- Toast-Meldungen für fehlgeschlagene Aktionen, die bisher still scheiterten (#33)

### Bekannte Probleme

- Fremdwährungen werden zum aktuellen statt zum historischen Kurs umgerechnet, der Performance-Graph rechnet nicht um (#1, #3–#6)

## [0.1.0] - 2026-12-04

Ausgangsstand: erste getaggte Version des bestehenden Depot Managers.

### Enthalten

- Auth mit Einladung durch Admin, Admin-Seite mit erzwungenem Passwortwechsel
- Mehrere Depots pro User, öffentlich, privat oder geteilt (lesen/schreiben)
- Transaktionen (Kauf, Verkauf, Ein- und Auszahlung, Dividende), Holdings mit WACB und P&L, Bulk-Erfassung, CSV-Import und -Export
- Kurse und Fundamentaldaten von Yahoo Finance mit Cache und nächtlichem Refresh
- KPIs (KGV, KBV, Dividendenrendite, D/E, EV/EBITDA), DCF-Rechner mit Sensitivitätstabelle, Aktienseite
- Performance-Graph, Dividendenkalender, Watchlist mit Tags, Dashboard mit Allokation

### Geändert

- GSD-Tooling und `.planning/` entfernt. Konventionen und Style-Guide liegen jetzt in `docs/`, dazu kommt eine `CLAUDE.md`
- `postinstall` generiert den Prisma-Client
- `dev.db` und Editor-Swap-Dateien sind nicht mehr versioniert

### Bekannte Probleme

- Die Rechnung mit Fremdwährungen ist fehlerhaft (`fxRate` ist immer 1, siehe #1–#6)

[Unreleased]: https://github.com/mr2cef/prsnl_wlth/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/mr2cef/prsnl_wlth/releases/tag/v0.1.0
