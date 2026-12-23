---
paths:
  - "src/**"
  - "scripts/**"
  - "prisma/**"
---

# Building blocks

Use the existing building blocks, do not rebuild them. Add new shared building blocks here:

- API route: `apiRoute()` (`src/lib/api/handler.ts`, `admin: true` for admins only, `confirmed: true` if the password must have been entered again; the client then calls `useConfirmPassword()` first, `src/components/password-confirm.tsx`), errors `notFound()`, `badRequest()`, `conflict()`, `tooManyRequests()`, `unavailable()` (`src/lib/api/errors.ts`)
- Request schemas for params, query and body, shared by route and client (`src/lib/api/schemas.ts`)
- Depot access: `findDepotForUser()`, `depotAccessWhere()` (`src/lib/depot-access.ts`)
- First admin: `ensureAdmin()` (`src/lib/initial-admin.ts`), used by the seed script and on server start in production (`prepareProduction()`, `src/lib/startup.ts`)
- Session: `requireUser()`/`requireAdmin()` in pages, `assertUser()`/`assertAdmin()`/`assertPasswordConfirmed()` in server actions (`src/lib/session.ts`)
- Transactions: `TransactionInputSchema`, `toTransactionsCreateData()` (with the trade-day rate), `tradeDayFxRates()`, `reconcileFxRates()` after every write (the depot currency may change meanwhile), currency change `setDepotCurrency()`, `ensureStocks()` (`src/lib/transactions.ts`)
- Yahoo: `yahoo` from `src/lib/stock/yahoo-client.ts`, no new `YahooFinance` instance; parts of the summary (fundamentals, events) through `loadQuoteSummary()` (`src/lib/stock/quote-summary.ts`)
- Open positions across all own depots: `loadOwnedHoldings()` (`src/lib/owned-holdings.ts`); dividend calendar: `loadDividendRows()` (`src/lib/dividends.ts`)
- Quotes and fundamentals: `getCachedQuotesSWR(tickers)` in pages (never blocks, one query for all tickers), `getCachedQuote()`/`getCachedFundamentals()` where fresh data is awaited (`src/lib/stock/service.ts`); reading the cache: `readCachedQuote()`/`readCachedQuotes()`, `readCachedFundamentals()` (`src/lib/stock/cache.ts`)
- Current FX rate: `getCachedFxRate()`, `getOldestFxTimestamp()`, `refreshFxRate()` (`src/lib/stock/fx-rate.ts`)
- Reloading market data: `refreshLater()` after the response (one queue, at most every 6 h per ticker), `refreshTickersNow()` at once (`src/lib/stock/service.ts`); refreshing a depot at once: `refreshDepotNow()` (`src/lib/depot-refresh.ts`), limited per user with `claimRefresh()`/`releaseRefresh()` (`src/lib/refresh-limit.ts`)
- Price history: `getPriceHistory()`, `backfillPrices()` (`src/lib/stock/price-history.ts`); FX history: `getFxSeries()`, `rateOnOrBefore()`, `loadTradeDayRates()` (`src/lib/stock/fx-history.ts`)
- Depot valuation: `loadDepotValuation()` (`src/lib/depot-valuation.ts`) loads and values, `valueTransactions()` values existing transactions (also those of a single ticker), `valueDepot()` and `toHoldingDto()` (`src/lib/valuation.ts`), cash/cost through `applyCashFlow()`/`computeCashFlows()` (`src/lib/holdings.ts`)
- KPIs of a range and since the start: `depotKpis()` (`src/lib/depot-kpis.ts`), always from the whole daily timeline, never from thinned points. Rates of return: `moneyWeightedGrowth()` (IRR), `timeWeightedGrowth()` (TWR and drawdown) (`src/lib/returns.ts`)
- Totals per currency for the dashboard: `summarizeByCurrency()` (`src/lib/depot-summary.ts`)
- Stocks in tables (KPIs + sparkline): `loadStockRows()` (`src/lib/stock/stock-rows.ts`); stock page: `loadStockPage()` (`src/lib/stock/stock-page.ts`)
- Grouping: `Map.groupBy()` (server only, older browsers lack it); toggling an element in a set: `toggled()` (`src/lib/utils.ts`)
- Performance timeline: `loadPerformanceTimeline()` (`src/lib/performance.ts`) with a cache in `DepotSnapshot` (`src/lib/depot-snapshot.ts`, valid until `firstChangedDay()` of the `timelineBasis()`), `convertPrices()` and `replayTimeline()` (`src/lib/performance-timeline.ts`) are pure calculations. Whoever writes prices or FX rates of past days calls `discardSnapshots()`
- Yahoo amounts in the reporting currency (USD for Shell in London): `inListingCurrency()` (`src/lib/stock/listing-currency.ts`), applied in `yahoo-provider.ts`. Everything in `FundamentalsCache` is in the listing currency
- Yahoo prices in pence and the like: `toMajorUnit()`, `majorCurrency()` (`src/lib/stock/minor-unit.ts`) wherever Yahoo data comes in
- Chart ranges: `MAIN_PRESETS`/`MORE_PRESETS`, `presetRange()`, `filterByRange()`, `dateTickFormatter()` (`src/lib/chart-range.ts`), selection `RangePicker` (`src/components/range-picker.tsx`)
- API from client components: `api.<area>.<action>()`, `ApiError`, `errorMessage()`, `toastError()` for errors without a place of their own, `pollUntil()` (`src/lib/api-client.ts`); loading data in the client: `useLoad()` with `SEARCH_DEBOUNCE_MS` for searches (`src/lib/use-load.ts`); a change by button with error and busy state: `useAction()` (`src/lib/use-action.ts`), manual refresh with a server limit (429 with waiting time): `useLimitedRefresh()` (`src/lib/use-limited-refresh.ts`), forms with a result through `useActionState`; keeping a dialog open while its content is working: `useBusyGuard()` (`src/lib/use-busy-guard.ts`)
- Transaction form: `TransactionFormSchema`, `transactionFields()`, `emptyTransactionForm()`, `toTransactionPayload()`, `withThousandSeparators()` (`src/lib/transaction-form.ts`), type selection `TransactionTypeSelect`
- CSV import and export: `previewCsvRows()`, `importablePayloads()`, `transactionsToCsv()` (`src/lib/csv-import.ts`)
- DCF: `buildDcfDraft()`, `toDcfInputs()`, `valueWithDcf()`, `computeSensitivity()` (`src/lib/dcf.ts`)
- UI: `SidebarShell`, `PageHeader`, `SectionHeader`, `GroupLabel`, `KpiGrid`/`KpiGridSkeleton`, loading states in a `loading.tsx` per page from `TableSkeleton`/`DepotGridSkeleton` (`src/components/page-skeletons.tsx`), `Money`, `Percent`, `Tag`, `DepotVisibility`, `SegmentedControl`, `SearchDropdown` (results below a search field), `AppLink` (every internal link, without prefetch; ESLint blocks `next/link`), `TickerLink` (tickers in tables), `Sparkline`, `EmptyState`, watchlist tags `TagBadge`/`TagEditor`/`TagFilter`, `TempPasswordField`, `DualCurrencyValue` (depot and listing currency), depot form fields `DepotFields`/`depotFieldValues()`, `FormError`/`FormSuccess`/`FormWarning`, charts through `chart-theme.tsx` (`AXIS_PROPS`, `GRID_PROPS`, `TOOLTIP_STYLE`, `CHART_COLORS`, `ChartPanel`, `ChartLegend`). Overview and looks: `docs/STYLE-GUIDE.md`, `docs/design/reference.html`
- Backups: `src/lib/backup/service.ts` (settings, run, list, restore), schedule `nextBackupAt()`, S3 calls `s3Client()`; settings and S3 keys in `<database>-backup.json`, never in the database. Restore: `stageRestore()` checks and prepares the file, `docker/entrypoint.sh` swaps it in on start. Path of the database: `DATABASE_PATH` (`src/lib/database-path.ts`)
- App name and color for title, manifest and browser bar: `APP_NAME`, `APP_SHORT_NAME`, `APP_THEME_COLOR` (`src/lib/app-meta.ts`)
- Installing as an app (PWA): `useInstallApp()` (`src/lib/use-install-app.ts`), entry “Install app” in `AppShell`, iPhone instructions `IosInstallDialog`. Manifest `src/app/manifest.ts`, service worker `public/sw.js` (caches only `offline.html`, never depot data), icons from `scripts/generate-icons.sh`
- Displaying numbers: `formatNumber()`, `formatCompact()`, `formatCurrency(v, cur, { compact, signed })`, `formatAmount()`, `formatPercent()`, `formatQuantity()`, `formatDate()`, `formatDateTime()` (fixed time zone), `formatBytes()`, `formatUnvalued()` (marks a partial sum: “excl. AAPL” / “AAPL at cost”), `gainLossClass()`, `priceChange()` (`src/lib/format.ts`), `formatKpi()`, `formatYield()` (`src/lib/format-kpi.ts`)
