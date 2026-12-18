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
3. PR `feat/v<version>` → `main` öffnen. Warten, bis die Checks registriert sind (`gh pr checks <pr>` zeigt `Check` und `Image`, notfalls kurz wiederholen), dann `gh pr checks <pr> --watch --fail-fast`. Nur bei grünen Checks mit Merge-Commit mergen, sonst abbrechen und berichten.
4. Auf `main` (nach `git pull`): Tag `v<version>` setzen und pushen. Der Tag startet den Workflow `Image`: Run-ID holen (`gh run list --workflow Image --branch v<version> --limit 1 --json databaseId --jq '.[0].databaseId'`, wiederholen, bis es einen gibt), dann `gh run watch <id> --exit-status`. Der letzte Schritt des Workflows prüft das Multi-Arch-Image. Schlägt der Run fehl: abbrechen und berichten, kein Release anlegen.
5. `gh release create v<version> --title "v<version>" --notes <CHANGELOG-Abschnitt dieser Version + Zeile „Docker: `ghcr.io/mr2cef/prsnl_wlth:<version>`“>`. Beim ersten Release mit Image Martin daran erinnern, das GHCR-Paket auf „public“ zu stellen (Package settings), sonst kann der Server nicht ohne Token ziehen.
6. Milestone schließen (`gh api -X PATCH repos/{owner}/{repo}/milestones/<nr> -f state=closed`).
7. Ergebnis berichten: Release-URL, Tag, Image, Anzahl der Issues.
