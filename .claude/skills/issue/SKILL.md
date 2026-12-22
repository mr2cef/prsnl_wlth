---
name: issue
description: Implement a GitHub issue of this repository, from the branch to the merge into the milestone's collecting branch. Use when an issue (#nr) is to be worked on.
argument-hint: <issue number>
---

Issue: $ARGUMENTS

1. Read `gh issue view <nr>`. The milestone (e.g. `v0.2.0`) determines the collecting branch `feat/v0.2.0`.
2. Branch off the current collecting branch: `refactor/<nr>-<short>`, `fix/<nr>-<short>` or `feat/<nr>-<short>`.
3. Implement. Commits follow Conventional Commits (`refactor:`, `fix:`, `feat:`, `docs:`, `test:`, `build:`, `chore:`, `style:`) with `Refs #<nr>` in the text. Formatting, refactoring and behavior changes in separate commits.
4. `npm run check` must be green.
5. Push and open a PR with base = collecting branch, never `main`. In the PR text: what, why, how tested.
6. Review (`/code-review`), implement the relevant points, then merge with a merge commit (`gh pr merge --merge`, no squash: `.git-blame-ignore-revs` needs the hashes).
7. `Closes #<nr>` has no effect on the collecting branch. Close the issue by hand: `gh issue close <nr> --comment "Done in #<pr>, ships with v<version>."`
