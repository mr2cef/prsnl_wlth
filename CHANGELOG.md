# Changelog

Alle nennenswerten Änderungen pro Version. Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach [SemVer](https://semver.org/lang/de/).

## [Unreleased]

Geplant für v0.3.0: [Milestone v0.3.0](https://github.com/mr2cef/prsnl_wlth/milestone/2)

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
