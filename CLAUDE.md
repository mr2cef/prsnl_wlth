# Depot Manager (prsnl_wlth)

Self-hosted portfolio tracker for a small group of value investors: depot value relative to its cost, plus KPIs (P/E, P/B, DCF). “Depot” is the term for a portfolio, everywhere.

## Commands

```bash
npm install                       # postinstall generates the Prisma client
npm run dev                       # http://localhost:3000
npm run check                     # typecheck + lint + format:check + knip + test
npx vitest run src/lib/__tests__/holdings.test.ts   # a single test file
npm run lint:fix && npm run format
npx prisma migrate dev --name <description> && npx prisma generate   # schema change
npx tsx scripts/seed-admin.ts     # admin admin@depot.local / admin1234 (must be changed at first login)
docker compose up -d --build      # production image locally (Dockerfile, docker/entrypoint.sh)
npx tsx scripts/perf-seed.ts      # load test DB perf.db (recreate it on the day of the measurement)
NODE_OPTIONS="--max-old-space-size=512 --expose-gc" npx tsx scripts/perf-bench.ts   # time, heap, event loop blocking per path
```

A Stop hook runs `npm run check` when code has changed. A PostToolUse hook formats every edited file with Prettier.

## Rules

Everything in the repository and on GitHub is written in English: code, comments, UI texts, docs, commits, issues, pull requests and release notes.

Coding rules live in `.claude/rules/` and are loaded for the path being edited: `code.md` (everything in `src/`), `server.md` (pages, routes, actions), `react.md` (components and UI). Design: `docs/design/reference.html` (reference), `docs/STYLE-GUIDE.md` (tokens, building blocks).

Use the existing building blocks, do not rebuild them. The list is in `.claude/rules/building-blocks.md`; it loads when working in `src/`, `scripts/` or `prisma/`. Read it before planning a change there, and add new shared building blocks to it.

## Architecture decisions

- The transaction log is the only source of truth. Holdings, WACB, P&L and cash are calculated from it. No cash account. `DepotSnapshot` is only a cache of the performance timeline: a day is valid as long as the fingerprint of depot currency and transactions up to that day matches, and it may be deleted at any time.
- `Transaction.ticker`/`quantity` are nullable (CASH_IN, CASH_OUT, DIVIDEND).
- FX: current value at the current rate (`FxRateCache`); cost, cash and dividends at the trade day's `Transaction.fxRate` (daily rates in `FxRateHistory`). Every write path sets `fxRate`; without a rate nothing is saved (503). Changing the depot currency recalculates every `fxRate`. No interactive `$transaction(async tx => …)`: the SQLite adapter only locks `BEGIN`, so queries of other requests would end up in the open transaction. Existing data: `npx tsx scripts/backfill-fx-rates.ts`.
- The cost of a position (`avgCost`) is in the currency paid (`costCurrency`), not in the listing currency. P&L in the listing currency only exists if the purchases were made in it.
- Quotes follow SWR (`getCachedQuotesSWR`): renders never block, a skeleton first and polling afterwards.
- Visibility per depot: public/private plus read/write shares for single users. Every user has exactly one watchlist.
- Bulk/CSV import is atomic in `prisma.$transaction`; duplicates are detected beforehand by date+type+ticker+price+quantity.
- A backup is the whole database file, not single depots. S3 keys and schedule live in a file next to the database, so they are never part of a backup and survive a restore. The running app never replaces its own database: it stages the file and exits, the entrypoint swaps it before the migrations.
- Whoever holds an admin session must not get the whole database with it: backups and the reset of an admin's password need the password again (`confirmed: true`), and better-auth's admin endpoints are closed over HTTP.
- Admins do not set passwords, only a temporary password plus `mustChangePassword`.

## Pitfalls

- The Prisma client is generated into `src/generated/prisma/` (gitignored). If it is missing or the schema has changed (also after a pull), run `npx prisma generate`: Prisma 7 no longer does this in `migrate dev`.
- npm 12 runs install scripts only for packages in `allowScripts` (`package.json`). Add new packages with a native build there. After a Node update, `npm rebuild better-sqlite3`.
- Prisma `Decimal` becomes a string in JSON, `BigInt` needs a replacer (`apiRoute` takes care of it).
- The CSP (`contentSecurityPolicy()` in `src/lib/csp.ts`, set in `src/proxy.ts`) allows scripts only with a nonce and everything else only from the app's own origin. Inline handlers (`onclick="…"`), foreign scripts, images or fonts fail silently in the browser: allow the source in the CSP or serve it locally. Avoid inline scripts of your own; never pass the nonce as a prop to client components (it ends up readable in the RSC payload).

## Constraints

- Free data sources only. Exchanges worldwide, not just the US.
- Runs on a small VPS, hence a lightweight stack.
- Deliberately not planned: real-time streaming, native app, broker connections, social features, benchmark comparison, intraday prices, historical KPI charts.

## Workflow

- The backlog is GitHub Issues, every version is a milestone (`gh issue list --milestone v0.2.0`). Labels: `bug`, `enhancement`, `tech-debt`, `fx`, `deployment`.
- `main` only contains released versions. One collecting branch `feat/v<version>` per milestone, one branch off it per issue. Issue PRs go into the collecting branch. Procedure: skill `/issue <nr>`.
- Every merge to `main` is a release: only through `/release <version>` and only when told to.
- `main` is protected, also for admins: changes only through a PR with green `Check`, `Image` and `CodeQL` jobs, no force push, no deletion. Renaming a CI job means updating the required checks in the branch protection.
- Security: Dependabot (`.github/dependabot.yml`) opens grouped PRs against `main` every week. Before merging, retarget them to the current collecting branch (`gh pr edit <nr> --base feat/v<version>`). Dependabot alerts, secret scanning and push protection are on as well (repository settings).
- CI (`.github/workflows/`): `Check` runs `npm audit --omit=dev --audit-level=high` and `npm run check` for every PR, `CodeQL` analyzes TypeScript and workflows (PRs, `main`, `feat/v*`, weekly), `Image` builds the Docker image for amd64 and arm64 on every PR and on `main` (cache) and pushes it to `ghcr.io/mr2cef/prsnl_wlth` on a release tag. CI does not deploy: the server pulls new images itself, server details do not belong in the repository.
