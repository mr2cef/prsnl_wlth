# Changelog

All notable changes per version. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning follows [SemVer](https://semver.org/).

## [Unreleased]

## [0.9.1] - 2026-12-24

Security hardening for backups and admin access (#139). Updating is recommended for everyone who uses backups.

### Upgrade

With Docker: pull the new image and restart. There is no migration, and `.env` and `docker-compose.yml` stay as they are.

```bash
docker compose pull && docker compose up -d
```

- If you pin a version with `DEPOT_VERSION`, set it to `0.9.1` in `.env`
- Backups of v0.9.0 can still be restored. A saved backup password shorter than 12 characters keeps working until you change it
- Behind a reverse proxy, set `TRUSTED_PROXIES` (see README), so the sign-in limit sees the real client address

### Added

- Downloading, restoring and deleting backups, changing the backup settings and resetting an admin's password ask for your password again, at most every 10 minutes (#140)
- The container log says which admin did what with the backups (#140)
- Warning for S3 endpoints without https (#140)

### Changed

- The admin endpoints under `/api/auth/admin/` are no longer reachable over HTTP; the app itself never used them that way (#140)
- New backup passwords need 12 characters, and the key derivation is stronger (#140)
- The Docker actions of the release workflow are pinned to commits (#140)

### Fixed

- A backup marked as encrypted was also restored if someone had replaced it with an unencrypted one (#140)
- API routes only accept changes from the app's own origin (#140)
- Restoring has size limits, so a manipulated file cannot fill the disk (#140)
- Admin → Backups scrolled past the end of the page (#138)

## [0.9.0] - 2026-12-23

Backups to your own S3 storage, and restoring them in the app (#132).

### Upgrade

With Docker: pull the new image and restart. `.env` and `docker-compose.yml` stay as they are.

```bash
docker compose stop
docker compose cp app:/data/depot.db ./depot-backup.db   # backup
docker compose pull && docker compose up -d
```

- If you pin a version with `DEPOT_VERSION`, set it to `0.9.0` in `.env`
- The database is migrated on start: only the cached fundamentals are marked for a refetch
- Set up backups under Admin → Backups. Nothing is backed up until then
- `.env` is not part of a backup. Keep it safe yourself, and also the password if you encrypt backups
- Restoring in the app restarts the container, so it needs a restart policy like `unless-stopped` in `docker-compose.yml`
- DCF values per share go down for companies with several share classes, for example Alphabet and Novo Nordisk

### Added

- Backups of the whole database to an S3-compatible bucket, for example at Scaleway: every 1 to 7 days or by click, the latest N are kept, optionally encrypted with a password (#133)
- Restore from the bucket or from a file. The backup is checked first, the replaced database is kept (#133)

### Fixed

- DCF: the value per share counts the shares of all classes. It was more than twice as high for Alphabet and 32% too high for Novo Nordisk (#134)
- The transaction form suggests the right currency for every exchange, for example Oslo, instead of silently keeping EUR. If it cannot be loaded, the form asks for it (#135)

## [0.8.0] - 2026-12-23

Returns for the selected time range, not only since the start (#129).

### Upgrade

With Docker: pull the new image and restart. `.env`, `docker-compose.yml` and the database stay as they are.

```bash
docker compose stop
docker compose cp app:/data/depot.db ./depot-backup.db   # backup
docker compose pull && docker compose up -d
```

- If you pin a version with `DEPOT_VERSION`, set it to `0.8.0` in `.env`
- If returns show N/A with a hint about negative cash, deposits are missing in the transactions. Add them as `CASH IN` to see the returns for that time
- `GET /api/depots/:id/performance` returns `{ points, kpis }` instead of a list of points. This only matters if you call the API yourself

### Added

- KPIs of the selected range: start value, net deposits, gain, money-weighted return (IRR), time-weighted return (TWR), largest drawdown and dividends, with the annual rate for more than a year (#130)
- Ranges 7D and YTD (#130)
- A hint when deposits are missing; returns over that time are N/A instead of wrong (#130)

### Fixed

- CAGR divided the gain since the start by the length of the selected range and was far too high for short ranges. It is now “Return per year”, money-weighted since the start (#130)
- A holding without a price no longer hides gain and return of the whole depot; it is counted at cost and marked (#130)

### Changed

- 7D, 3M, 1Y, 5Y and All are one click away, all other ranges and custom dates are behind “⋯”, also on the stock page (#130)
- The depot page opens with the last year instead of the whole history (#130)
- Changelog and project documentation in English (#127, #128)

## [0.7.0] - 2026-12-23

Safer, faster, and with correct ratios for stocks in foreign currencies (#83, #85, #90, #116).

### Upgrade

With Docker (v0.5.0 or later): pull the new image and restart. `.env` and `docker-compose.yml` stay as they are.

```bash
docker compose stop
docker compose cp app:/data/depot.db ./depot-backup.db   # backup
docker compose pull && docker compose up -d
```

- If you pin a version with `DEPOT_VERSION`, set it to `0.7.0` in `.env`
- The database is migrated on start. Transactions, depots and users stay unchanged, sessions stay valid
- P/B, EV/EBITDA and DCF are fetched again in the background the next time a stock is opened; until then the old values are shown
- Your own DCF inputs keep the saved cash flow. For stocks that report in another currency (e.g. Shell in London), check it or click “Reset to API data”; that resets all your inputs for the stock
- Recommended behind a reverse proxy: set `TRUSTED_PROXIES` in `.env`, so the login limit uses the real client address (see README, “Configuration”)
- The new Content-Security-Policy blocks foreign scripts and embedding in other pages. This only matters if you show the app in an iframe or your proxy injects scripts
- Without Docker: Node.js 24 or newer, `npm install`, `npx prisma migrate deploy`, `npm run build`, restart

### Added

- Loading skeletons for every area, page changes respond at once (#112)
- Content-Security-Policy and other security headers (#103)
- After 10 failed sign-ins an email address is locked for that IP for 15 minutes; `TRUSTED_PROXIES` for running behind a reverse proxy (#100, #105)
- Automated security checks: Dependabot, `npm audit` and CodeQL in CI, base image pinned by digest (#98)
- Reproducible load measurement with its own test database (#96)

### Fixed

- P/B, EV/EBITDA and DCF mixed pence and pounds, or reporting and listing currency (Vodafone's P/B was 81 instead of 0.69) (#117)
- The cost of a foreign stock is shown in the currency paid; no more invented gain in the listing currency. Values in the depot currency were right (#117)
- A temporary password only allows changing the password, also through the API (#100)
- Dividends can be reloaded only every 15 minutes per user (#100)
- The dividend calendar shows fractions of a share (#113)

### Changed

- The performance timeline is stored per depot and only extended (#99); ranges over a year show one point per week (#101)
- Fewer database queries for many quotes, no duplicate requests and no prefetching of pages (#102, #104)
- Next.js 16.5, React 19.3, better-auth 1.7, recharts 3, yahoo-finance2 4 and other dependencies updated (#97, #106, #108, #110, #111)
- Node.js 24 is required to run without Docker (#108)
- Code cleaned up, more tests (#107, #113, #114, #115)

### Known issues

- DCF: with several share classes (e.g. Novo Nordisk) the value per share is too high (#118)

## [0.6.0] - 2026-12-18

Installable as an app, and a much faster performance chart (#77, #87).

### Added

- The app can be installed (PWA): manifest, its own icon (price line), offline page and “Install app” in the sidebar; Chrome/Android open the install dialog, iPhone/iPad show instructions. The service worker only caches the offline page, never depot data (#86)

### Fixed

- The performance chart blocked the event loop for minutes on small servers and drove the process to its heap limit: prices are now converted without a quadratic loop, once per currency and day (2.5 s → 0.55 s for 63,000 daily prices) (#88)
- Tickers with a shorter history than the depot are no longer reloaded from Yahoo on every visit (#88)
- Stock pages are no longer prefetched from the holdings and watchlist tables (#88)

### Changed

- Docker image: `tini` as init, healthcheck with `curl` instead of one Node process per check (#88)

## [0.5.0] - 2026-12-18

Deployment with Docker: one image for amd64 and arm64, built and checked in GitHub Actions (#15, #68).

### Added

- Docker image `ghcr.io/mr2cef/prsnl_wlth` for `linux/amd64` and `linux/arm64`, and `docker-compose.yml`: migrations on start, database in the volume, healthcheck, runs without root (#71)
- The first start on an empty database creates an admin with a random password (logged once, must be changed at the first login) (#71)
- `GET /api/health` checks the database (#71)
- CI: `npm run check` for every PR; image build with a smoke test on both architectures; release tags publish the image (#72, #75)

### Changed

- Without `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` or `DATABASE_URL` the server does not start in production (#71)
- `NEXT_PUBLIC_APP_URL` is gone; logins are only accepted from `BETTER_AUTH_URL` (#71)
- The seed script uses better-auth's password hashing; the admin must change the password at the first login, `--reset` ends their sessions (#71)
- README restructured, Docker as the main path (#74)

### Upgrade

- `NEXT_PUBLIC_APP_URL` can be removed from `.env`; `BETTER_AUTH_URL` must be the address opened in the browser

## [0.4.0] - 2026-12-18

Correct calculation with foreign currencies (#1, #3–#6) and a code cleanup (#43).

### Added

- Daily exchange rates (`FxRateHistory`): every transaction stores the rate of its trade day; without a rate nothing is saved (#39)
- “Refresh” button on the depot page fetches prices, ratios and FX rates at once, at most every 15 minutes per depot (#60)
- Totals without a current rate say so next to the number: “excl. AAPL” or “AAPL at cost” (#61)
- CSV export of transactions, protected against formula injection in spreadsheet programs (#66)

### Changed

- The stock page values positions like the depot page, with dividends and converted P&L (#61)
- Changing the depot currency no longer uses an interactive database transaction; rates are reconciled afterwards (#61)
- Finnhub fallback and `FINNHUB_API_KEY` removed, market data only from Yahoo (#54, #55, #56)
- Shared building blocks instead of duplicated code: pages calculate in `src/lib`, `useLoad()`, `useAction()`, `useBusyGuard()`, `SearchDropdown`, one password dialog, shared depot fields, split dialogs for transactions, CSV and watchlist (#48, #50–#52, #57, #58, #62–#66)

### Fixed

- Cash, cost and dividends in foreign currencies were calculated with a rate of 1 or today's rate (#1, #3, #4)
- An amount without an FX rate was silently added as if it were in the depot currency (#5)
- The performance chart did not convert the market value into the depot currency; London prices in pence were counted as pounds (#6, #47)
- The performance chart dropped days without a price (#40, #44) and silently fell back to “All” when choosing a range (#41, #45)
- Ratios were missing after a CSV import (#59, #60)
- The required password change could be lifted without changing it, and the dialog came back after the change (#49, #53)
- Dialogs could be closed while saving, which swallowed errors and allowed double bookings (#63–#66)
- Search results could not be selected with the keyboard, search errors were not shown (#62)

### Upgrade

- `npx prisma migrate deploy` (table `FxRateHistory`, corrects cached prices in pence)
- `npx tsx scripts/backfill-fx-rates.ts` sets the trade-day rate for existing transactions
- `FINNHUB_API_KEY` can be removed from `.env`

### Known issues

- Certificates without a Yahoo price are carried at their purchase price in the performance chart and left out on the depot page (#42)

## [0.3.0] - 2026-12-04

A consistent frontend based on a design reference (#34, #35).

### Added

- `docs/design/reference.html`: all UI building blocks in the real tokens, dark and light
- Shared building blocks `SidebarShell`, `Tag`, `SegmentedControl`, `Sparkline`, `EmptyState`, `KpiGridSkeleton`, chart theme with `ChartPanel` and `ChartLegend`, `formatDate()`, `formatQuantity()`, `formatCompact()`

### Changed

- New tokens: warm neutral grays, an ochre accent only for active navigation, focus and the chart line; green/red only for gains and losses
- IBM Plex Sans and Mono instead of Inter, radii 6/4 px, hairlines instead of shadows
- KPIs as one strip, tables without a card, numbers right-aligned, a total row in the holdings
- Amounts in tables and KPIs in full precision instead of shortened; gains with “+”; transaction prices with their stored decimals; dates everywhere as “04 Dec 2026”
- Labels in sentence case

### Fixed

- Chart colors were invalid (`hsl()` around oklch tokens)
- Cash was in the price column of the holdings table; the depot total was unformatted
- CAGR was extrapolated from periods under a year
- Watchlist and dividend amounts bypassed the formatting
- “Watching” could not be reached with the keyboard
- Rounded zero values showed “-0.00”

### Known issues

- The performance timeline does not convert foreign currencies, so the depot page and the dashboard differ (#1, #3–#6)

## [0.2.0] - 2026-12-04

Refactoring and coding standards: shared building blocks instead of duplicated code, no new features. `src/` without tests 11,186 → 10,737 lines, tests 165 → 212.

### Changed

- API routes go through `apiRoute()` with Zod schemas, shared errors and a depot access check (#26)
- One depot valuation for the depot page and the dashboard (`valueDepot`, `loadDepotValuation`); both now show the same value (#28)
- Client components use a typed API client instead of `fetch`; one shared transaction form for the dialog, bulk entry and CSV import (#29)
- UI building blocks `PageHeader`, `KpiGrid`, `Money`, `Percent`, `FormError` and others; one shade of green for gains (#30)
- Large components split, logic moved to `src/lib/` with tests (DCF, CSV import, transaction fields) (#31)
- Dead code and unused dependencies removed, `knip` runs in `npm run check` (#32)
- Claude Code setup: rules, hooks, skills (#27)

### Fixed

- The cash balance of depots without deposits was negative; dividends got lost in the valuation (#28)
- The watchlist crashed when adding a stock (ratios as text) (#29)
- “12,50” was read as 1250 in the CSV import and the bulk form (#29, #31)
- DCF sensitivity table for rates below 2% and negative growth (#31)
- Missing FX rate: amounts are no longer added unconverted, P&L and cash then show N/A instead of wrong values (#33)
- The depot currency is stored in upper case; readers no longer see edit/delete (#33)

### Added

- Toast messages for failed actions that used to fail silently (#33)

### Known issues

- Foreign currencies are converted at the current instead of the historical rate, the performance chart does not convert (#1, #3–#6)

## [0.1.0] - 2026-12-04

Baseline: first tagged version of the existing Depot Manager.

### Included

- Auth with invitation by an admin, admin page with enforced password change
- Several depots per user, public, private or shared (read/write)
- Transactions (buy, sell, deposit, withdrawal, dividend), holdings with WACB and P&L, bulk entry, CSV import and export
- Prices and fundamentals from Yahoo Finance with a cache and a nightly refresh
- KPIs (P/E, P/B, dividend yield, D/E, EV/EBITDA), DCF calculator with sensitivity table, stock page
- Performance chart, dividend calendar, watchlist with tags, dashboard with allocation

### Changed

- GSD tooling and `.planning/` removed. Conventions and style guide now live in `docs/`, along with a `CLAUDE.md`
- `postinstall` generates the Prisma client
- `dev.db` and editor swap files are no longer versioned

### Known issues

- Calculations with foreign currencies are wrong (`fxRate` is always 1, see #1–#6)

[Unreleased]: https://github.com/mr2cef/prsnl_wlth/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/mr2cef/prsnl_wlth/releases/tag/v0.1.0
