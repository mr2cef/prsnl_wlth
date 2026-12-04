---
name: issue
description: Ein GitHub-Issue dieses Repos umsetzen, von Branch bis Merge in den Sammel-Branch des Milestones. Verwenden, wenn ein Issue (#nr) bearbeitet werden soll.
argument-hint: <issue-nummer>
---

Issue: $ARGUMENTS

1. `gh issue view <nr>` lesen. Der Milestone (z. B. `v0.2.0`) bestimmt den Sammel-Branch `feat/v0.2.0`.
2. Branch vom aktuellen Sammel-Branch abzweigen: `refactor/<nr>-<kurz>`, `fix/<nr>-<kurz>` oder `feat/<nr>-<kurz>`.
3. Umsetzen. Commits nach Conventional Commits (`refactor:`, `fix:`, `feat:`, `docs:`, `test:`, `build:`, `chore:`, `style:`) mit `Refs #<nr>` im Text. Formatierung, Refactoring und Verhaltensänderung in getrennten Commits.
4. `npm run check` muss grün sein.
5. Pushen und PR mit Basis = Sammel-Branch öffnen, nie `main`. Im PR-Text: was, warum, wie geprüft.
6. Review (`/code-review`), relevante Punkte umsetzen, dann mit Merge-Commit mergen (`gh pr merge --merge`, kein Squash: `.git-blame-ignore-revs` braucht die Hashes).
7. `Closes #<nr>` wirkt auf dem Sammel-Branch nicht. Issue von Hand schließen: `gh issue close <nr> --comment "Erledigt in #<pr>, kommt mit v<version>."`
