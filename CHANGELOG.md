# Changelog

Alle nennenswerten Änderungen pro Version. Format angelehnt an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), Versionierung nach [SemVer](https://semver.org/lang/de/).

## [Unreleased]

Geplant für v0.2.0: [Milestone v0.2.0](https://github.com/mr2cef/prsnl_wlth/milestone/1)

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
