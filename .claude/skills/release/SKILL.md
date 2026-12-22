---
name: release
description: Release a finished version. Merges the collecting branch into main, sets the tag and the GitHub release.
argument-hint: <version, e.g. 0.2.0>
disable-model-invocation: true
---

Version: $ARGUMENTS

1. Check the preconditions, otherwise stop and report:
   - the current branch is `feat/v<version>`, the working tree is clean
   - `gh issue list --milestone v<version> --state open` is empty
   - `npm run check` is green
2. On the collecting branch:
   - `npm version <version> --no-git-tag-version`
   - In `CHANGELOG.md`, turn the section `[Unreleased]` into `[<version>] - <today>` and add a new empty `[Unreleased]` above it. One line per PR merged since the last tag, grouped by kind of change.
   - Commit `chore(release): v<version>`, push.
3. Open the PR `feat/v<version>` → `main`. Wait until the checks are registered (`gh pr checks <pr>` shows `Check` and `Image`, repeat briefly if needed), then `gh pr checks <pr> --watch --fail-fast`. Merge with a merge commit only if the checks are green, otherwise stop and report.
4. On `main` (after `git pull`): set the tag `v<version>` and push it. The tag starts the workflow `Image`: get the run ID (`gh run list --workflow Image --branch v<version> --limit 1 --json databaseId --jq '.[0].databaseId'`, repeat until there is one), then `gh run watch <id> --exit-status`. The last step of the workflow checks the multi-arch image. If the run fails: stop and report, do not create a release.
5. `gh release create v<version> --title "v<version>" --notes <CHANGELOG section of this version + the line “Docker: `ghcr.io/mr2cef/prsnl_wlth:<version>`”>`. On the first release with an image, remind Martin to set the GHCR package to “public” (package settings), otherwise the server cannot pull without a token.
6. Close the milestone (`gh api -X PATCH repos/{owner}/{repo}/milestones/<nr> -f state=closed`).
7. Report the result: release URL, tag, image, number of issues.
