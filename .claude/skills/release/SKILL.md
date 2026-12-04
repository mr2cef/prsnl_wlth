---
name: release
description: Eine fertige Version releasen. Merged den Sammel-Branch nach main, setzt Tag und GitHub-Release.
argument-hint: <version, z. B. 0.2.0>
disable-model-invocation: true
---

Version: $ARGUMENTS

1. Voraussetzungen prüfen, sonst abbrechen und berichten:
   - aktueller Branch ist `feat/v<version>`, Arbeitsverzeichnis sauber
   - `gh issue list --milestone v<version> --state open` ist leer
   - `npm run check` ist grün
2. Auf dem Sammel-Branch:
   - `npm version <version> --no-git-tag-version`
   - In `CHANGELOG.md` den Abschnitt `[Unreleased]` zu `[<version>] - <heute>` machen und einen neuen leeren `[Unreleased]` darüber anlegen. Pro gemergtem PR seit dem letzten Tag eine Zeile, gruppiert nach Art der Änderung.
   - Commit `chore(release): v<version>`, pushen.
3. PR `feat/v<version>` → `main` öffnen, nach grünem Check mit Merge-Commit mergen.
4. Auf `main` (nach `git pull`): Tag `v<version>` setzen und pushen. `gh release create v<version> --title "v<version>" --notes <CHANGELOG-Abschnitt dieser Version>`.
5. Milestone schließen (`gh api -X PATCH repos/{owner}/{repo}/milestones/<nr> -f state=closed`).
6. Ergebnis berichten: Release-URL, Tag, Anzahl der Issues.
