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

Use the existing building blocks, do not rebuild them. Add new shared building blocks here:

- API route: `apiRoute()` (`src/lib/api/handler.ts`), errors `notFound()`, `badRequest()`, `conflict()`, `tooManyRequests()`, `unavailable()` (`src/lib/api/errors.ts`)
- Request schemas for params, query and body, shared by route and client (`src/lib/api/schemas.ts`)
- Depot access: `findDepotForUser()`, `depotAccessWhere()` (`src/lib/depot-access.ts`)
- First admin: `ensureAdmin()` (`src/lib/initial-admin.ts`), used by the seed script and on server start in production (`prepareProduction()`, `src/lib/startup.ts`)
- Session: `requireUser()`/`requireAdmin()` in pages, `assertUser()`/`assertAdmin()` in server actions (`src/lib/session.ts`)
- Transactions: `TransactionInputSchema`, `toTransactionsCreateData()` (with the trade-day rate), `tradeDayFxRates()`, `reconcileFxRates()` after every write (the depot currency may change meanwhile), currency change `setDepotCurrency()`, `ensureStocks()` (`src/lib/transactions.ts`)
- Yahoo: `yahoo` from `src/lib/stock/yahoo-client.ts`, no new `YahooFinance` instance; parts of the summary (fundamentals, events) through `loadQuoteSummary()` (`src/lib/stock/quote-summary.ts`)
- Open positions across all own depots: `loadOwnedHoldings()` (`src/lib/owned-holdings.ts`); dividend calendar: `loadDividendRows()` (`src/lib/dividends.ts`)
- Quotes and fundamentals: `getCachedQuotesSWR(tickers)` in pages (never blocks, one query for all tickers), `getCachedQuote()`/`getCachedFundamentals()` where fresh data is awaited (`src/lib/stock/service.ts`); reading the cache: `readCachedQuote()`/`readCachedQuotes()`, `readCachedFundamentals()` (`src/lib/stock/cache.ts`)
- Current FX rate: `getCachedFxRate()`, `getOldestFxTimestamp()`, `refreshFxRate()` (`src/lib/stock/fx-rate.ts`)
- Reloading market data: `refreshLater()` after the response (one queue, at most every 6 h per ticker), `refreshTickersNow()` at once (`src/lib/stock/service.ts`); refreshing a depot at once: `refreshDepotNow()` (`src/lib/depot-refresh.ts`), limited per user with `claimRefresh()`/`releaseRefresh()` (`src/lib/refresh-limit.ts`)
- Price history: `getPriceHistory()`, `backfillPrices()` (`src/lib/stock/price-history.ts`); FX history: `getFxSeries()`, `rateOnOrBefore()`, `loadTradeDayRates()` (`src/lib/stock/fx-history.ts`)
- Depot valuation: `loadDepotValuation()` (`src/lib/depot-valuation.ts`) loads and values, `valueTransactions()` values existing transactions (also those of a single ticker), `valueDepot()` and `toHoldingDto()` (`src/lib/valuation.ts`), cash/cost through `applyCashFlow()`/`computeCashFlows()` (`src/lib/holdings.ts`)
- KPIs of a period (return, CAGR): `depotKpis()` (`src/lib/depot-kpis.ts`)
- Totals per currency for the dashboard: `summarizeByCurrency()` (`src/lib/depot-summary.ts`)
- Stocks in tables (KPIs + sparkline): `loadStockRows()` (`src/lib/stock/stock-rows.ts`); stock page: `loadStockPage()` (`src/lib/stock/stock-page.ts`)
- Grouping: `Map.groupBy()` (server only, older browsers lack it); toggling an element in a set: `toggled()` (`src/lib/utils.ts`)
- Performance timeline: `loadPerformanceTimeline()` (`src/lib/performance.ts`) with a cache in `DepotSnapshot` (`src/lib/depot-snapshot.ts`, valid until `firstChangedDay()` of the `timelineBasis()`), `convertPrices()` and `replayTimeline()` (`src/lib/performance-timeline.ts`) are pure calculations. Whoever writes prices or FX rates of past days calls `discardSnapshots()`
- Yahoo amounts in the reporting currency (USD for Shell in London): `inListingCurrency()` (`src/lib/stock/listing-currency.ts`), applied in `yahoo-provider.ts`. Everything in `FundamentalsCache` is in the listing currency
- Yahoo prices in pence and the like: `toMajorUnit()`, `majorCurrency()` (`src/lib/stock/minor-unit.ts`) wherever Yahoo data comes in
- Chart ranges: `RANGE_PRESETS`, `presetRange()`, `filterByRange()` (`src/lib/chart-range.ts`)
- API from client components: `api.<area>.<action>()`, `ApiError`, `errorMessage()`, `toastError()` for errors without a place of their own, `pollUntil()` (`src/lib/api-client.ts`); loading data in the client: `useLoad()` with `SEARCH_DEBOUNCE_MS` for searches (`src/lib/use-load.ts`); a change by button with error and busy state: `useAction()` (`src/lib/use-action.ts`), manual refresh with a server limit (429 with waiting time): `useLimitedRefresh()` (`src/lib/use-limited-refresh.ts`), forms with a result through `useActionState`; keeping a dialog open while its content is working: `useBusyGuard()` (`src/lib/use-busy-guard.ts`)
- Transaction form: `TransactionFormSchema`, `transactionFields()`, `emptyTransactionForm()`, `toTransactionPayload()`, `withThousandSeparators()` (`src/lib/transaction-form.ts`), type selection `TransactionTypeSelect`
- CSV import and export: `previewCsvRows()`, `importablePayloads()`, `transactionsToCsv()` (`src/lib/csv-import.ts`)
- DCF: `buildDcfDraft()`, `toDcfInputs()`, `valueWithDcf()`, `computeSensitivity()` (`src/lib/dcf.ts`)
- UI: `SidebarShell`, `PageHeader`, `SectionHeader`, `GroupLabel`, `KpiGrid`/`KpiGridSkeleton`, loading states in a `loading.tsx` per page from `TableSkeleton`/`DepotGridSkeleton` (`src/components/page-skeletons.tsx`), `Money`, `Percent`, `Tag`, `DepotVisibility`, `SegmentedControl`, `SearchDropdown` (results below a search field), `AppLink` (every internal link, without prefetch; ESLint blocks `next/link`), `TickerLink` (tickers in tables), `Sparkline`, `EmptyState`, watchlist tags `TagBadge`/`TagEditor`/`TagFilter`, `TempPasswordField`, `DualCurrencyValue` (depot and listing currency), depot form fields `DepotFields`/`depotFieldValues()`, `FormError`/`FormSuccess`/`FormWarning`, charts through `chart-theme.tsx` (`AXIS_PROPS`, `GRID_PROPS`, `TOOLTIP_STYLE`, `CHART_COLORS`, `ChartPanel`, `ChartLegend`). Overview and looks: `docs/STYLE-GUIDE.md`, `docs/design/reference.html`
- App name and color for title, manifest and browser bar: `APP_NAME`, `APP_SHORT_NAME`, `APP_THEME_COLOR` (`src/lib/app-meta.ts`)
- Installing as an app (PWA): `useInstallApp()` (`src/lib/use-install-app.ts`), entry “Install app” in `AppShell`, iPhone instructions `IosInstallDialog`. Manifest `src/app/manifest.ts`, service worker `public/sw.js` (caches only `offline.html`, never depot data), icons from `scripts/generate-icons.sh`
- Displaying numbers: `formatNumber()`, `formatCompact()`, `formatCurrency(v, cur, { compact, signed })`, `formatAmount()`, `formatPercent()`, `formatQuantity()`, `formatDate()`, `formatUnvalued()` (marks a partial sum: “excl. AAPL” / “AAPL at cost”), `gainLossClass()`, `priceChange()` (`src/lib/format.ts`), `formatKpi()`, `formatYield()` (`src/lib/format-kpi.ts`)

## Architecture decisions

- The transaction log is the only source of truth. Holdings, WACB, P&L and cash are calculated from it. No cash account. `DepotSnapshot` is only a cache of the performance timeline: a day is valid as long as the fingerprint of depot currency and transactions up to that day matches, and it may be deleted at any time.
- `Transaction.ticker`/`quantity` are nullable (CASH_IN, CASH_OUT, DIVIDEND).
- FX: current value at the current rate (`FxRateCache`); cost, cash and dividends at the trade day's `Transaction.fxRate` (daily rates in `FxRateHistory`). Every write path sets `fxRate`; without a rate nothing is saved (503). Changing the depot currency recalculates every `fxRate`. No interactive `$transaction(async tx => …)`: the SQLite adapter only locks `BEGIN`, so queries of other requests would end up in the open transaction. Existing data: `npx tsx scripts/backfill-fx-rates.ts`.
- The cost of a position (`avgCost`) is in the currency paid (`costCurrency`), not in the listing currency. P&L in the listing currency only exists if the purchases were made in it.
- Quotes follow SWR (`getCachedQuotesSWR`): renders never block, a skeleton first and polling afterwards.
- Visibility per depot: public/private plus read/write shares for single users. Every user has exactly one watchlist.
- Bulk/CSV import is atomic in `prisma.$transaction`; duplicates are detected beforehand by date+type+ticker+price+quantity.
- Admins do not set passwords, only a temporary password plus `mustChangePassword`.

## Pitfalls

- The Prisma client is generated into `src/generated/prisma/` (gitignored). If it is missing or the schema has changed (also after a pull), run `npx prisma generate`: Prisma 7 no longer does this in `migrate dev`.
- npm 12 runs install scripts only for packages in `allowScripts` (`package.json`). Add new packages with a native build there. After a Node update, `npm rebuild better-sqlite3`.
- Prisma `Decimal` becomes a string in JSON, `BigInt` needs a replacer (`apiRoute` takes care of it).
- The CSP (`contentSecurityPolicy()` in `src/lib/csp.ts`, set in `src/proxy.ts`) allows scripts only with a nonce and everything else only from the app's own origin. Inline handlers (`onclick="…"`), foreign scripts, images or fonts fail silently in the browser: allow the source in the CSP or serve it locally. Avoid inline scripts of your own; never pass the nonce as a prop to client components (it ends up readable in the RSC payload).

## Constraints

- Free data sources only. Exchanges worldwide, not just the US.
- Runs on a small VPS, hence a lightweight stack.
- Deliberately not planned: real-time streaming, native app, broker connections, social features, benchmark/TWR comparison, historical KPI charts.

## Workflow

- The backlog is GitHub Issues, every version is a milestone (`gh issue list --milestone v0.2.0`). Labels: `bug`, `enhancement`, `tech-debt`, `fx`, `deployment`.
- `main` only contains released versions. One collecting branch `feat/v<version>` per milestone, one branch off it per issue. Issue PRs go into the collecting branch. Procedure: skill `/issue <nr>`.
- Every merge to `main` is a release: only through `/release <version>` and only when told to.
- `main` is protected, also for admins: changes only through a PR with green `Check`, `Image` and `CodeQL` jobs, no force push, no deletion. Renaming a CI job means updating the required checks in the branch protection.
- Security: Dependabot (`.github/dependabot.yml`) opens grouped PRs against `main` every week. Before merging, retarget them to the current collecting branch (`gh pr edit <nr> --base feat/v<version>`). Dependabot alerts, secret scanning and push protection are on as well (repository settings).
- CI (`.github/workflows/`): `Check` runs `npm audit --omit=dev --audit-level=high` and `npm run check` for every PR, `CodeQL` analyzes TypeScript and workflows (PRs, `main`, `feat/v*`, weekly), `Image` builds the Docker image for amd64 and arm64 on every PR and on `main` (cache) and pushes it to `ghcr.io/mr2cef/prsnl_wlth` on a release tag. CI does not deploy: the server pulls new images itself, server details do not belong in the repository.
