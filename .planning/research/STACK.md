# Stack Research

**Domain:** v1.1 Analytics additions — KPIs, DCF, performance graph, dividend calendar, watchlist
**Researched:** 2026-02-25
**Confidence:** HIGH — verified via npm registry, GitHub, and project source files

> **Context:** This is a SUBSEQUENT MILESTONE research file. The v1.0 stack (Next.js 16, React 19, Prisma 7, SQLite, shadcn/ui, yahoo-finance2 v3, date-fns, zod, react-hook-form) is already installed and validated. This file covers ONLY what needs to change or be added for v1.1.

---

## What Does NOT Need to Change

The existing stack already covers almost everything v1.1 needs:

| v1.1 Feature | How Existing Stack Already Handles It |
|---|---|
| KPIs (P/E, P/B, EV/EBITDA, Debt/Equity, Dividend Yield) | `FundamentalsCache` table stores all five values; `yahoo-finance2` `quoteSummary` with `defaultKeyStatistics`, `financialData`, `summaryDetail` modules already supplies the data |
| Graceful N/A for missing KPIs | Nullable `Decimal?` fields in `FundamentalsCache`; render `—` when null |
| DCF calculator (formula) | Pure TypeScript math — no library; inputs stored in existing `DcfOverride` schema model |
| DCF auto-population | `FundamentalsCache.freeCashFlow` and `FundamentalsCache.sharesOutstanding` already fetched |
| Dividend calendar data | `yahoo-finance2` `quoteSummary` with `calendarEvents` + `summaryDetail` modules return `exDividendDate`, `dividendDate`, `dividendRate`; `Dividend` table already exists |
| Watchlist + multi-tag | `WatchlistEntry`, `Tag`, `WatchlistTag` junction already in schema; fully normalised |
| Performance graph data | `DepotSnapshot` table (`investedCapital`, `marketValue`, `date` per depot) already exists |
| Nightly refresh jobs | `croner` already installed; existing refresh job framework to extend |

---

## Recommended Stack Additions

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| recharts | ^3.7.0 | Performance graph (AreaChart: invested capital vs market value over time) | Only new dependency needed. React-native SVG library with explicit React 19 peer dependency (`^19.0.0` — confirmed via `npm info recharts peerDependencies`). 9.5M weekly downloads; actively maintained (3.7.0 released Jan 2026). shadcn's `chart` component is built directly on recharts — no additional abstraction layer. `AreaChart` or `ComposedChart` with two `Area` series handles the two-series time overlay exactly. |

### Supporting Libraries

No additional npm packages beyond recharts. All other v1.1 features are covered by the existing stack.

| Feature | What Provides It | Notes |
|---------|-----------------|-------|
| shadcn chart component | `npx shadcn@latest add chart` (generates `chart.tsx`, zero new npm dep) | Copy-paste approach — generates a recharts wrapper matching the existing shadcn design tokens and dark mode CSS variables |
| DCF formula | TypeScript utility function (no library) | Two-stage Gordon Growth Model: project FCF for N years at `growthRate1`, terminal value at `growthRate2`, discount at `discountRate`. ~15 lines of math |
| KPI display | Existing shadcn `Table`, `Badge`, `Card` components | No new components needed |
| Dividend calendar | Existing shadcn `Table` or `Calendar` component + date-fns | date-fns already installed for date formatting |
| Watchlist tag filtering | Prisma query with `where: { tags: { some: { tag: { name } } } }` | No ORM extension needed |

### Development Tools

No new dev tools needed. TypeScript, ESLint, vitest are already installed and configured.

---

## Installation

```bash
# One new runtime dependency
npm install recharts@^3.7.0

# Add shadcn chart component (generates src/components/ui/chart.tsx — no new npm package)
npx shadcn@latest add chart
```

That is the complete installation for v1.1.

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| recharts 3.x | Chart.js + react-chartjs-2 | When dataset exceeds ~5,000 points per chart (Canvas avoids SVG DOM pressure). Not relevant here — performance graphs have at most one point per trading day over a few years, well under 1,000 points. |
| recharts 3.x | `@tremor/react` | When you want zero-config chart primitives and do not need custom tooltip/legend control. Avoid here: Tremor is itself built on recharts, adding a dependency layer without benefit; shadcn chart already provides equivalent DX with full control. |
| recharts 3.x | Visx (Airbnb) | When D3-level composability and canvas/WebGL rendering are required. Steep learning curve — not justified for one or two chart types. |
| recharts 3.x | ECharts (Apache) | When rendering 100k+ data points, heatmaps, or complex financial charts. Heavyweight (~700 kB); overkill for this dataset and chart type. |
| recharts 3.x | TradingView Lightweight Charts | Best-in-class for OHLCV candlestick charts. Overkill and wrong chart type — the performance graph is an area chart, not a candlestick. Consider adding alongside recharts only if OHLCV views are added in a future milestone. |
| Pure TypeScript DCF | mathjs, financial.js | When many financial formula types are needed across the codebase. DCF is one formula (~15 lines); pulling a library for this adds bundle weight with zero benefit. |
| Normalised Tag model (existing schema) | Prisma `String` field storing comma-separated tags | Already using the correct approach. A flat string field prevents efficient filtering ("show all entries tagged 'undervalued'") and loses referential integrity. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `@tremor/react` | Adds ~140 kB bundle, wraps recharts (already a dep via shadcn chart), reduces composability | shadcn `chart` component + recharts directly |
| shadcn chart with recharts v2 | Project should install recharts v3 (React 19 peer dep explicit, active maintenance). shadcn PR #8486 (official recharts v3 upgrade) was open and unmerged as of 2026-02-25, but recharts v3 is backward-compatible for the chart types used here. If the generated `chart.tsx` uses any deprecated v2 props, patch inline — it is copy-pasted code, not a locked library. | recharts 3.x + inspect generated chart.tsx |
| `react-financial-charts` | Fork of stockcharts — sparse maintenance, no explicit React 19 peer dep | recharts 3.x |
| External paid data APIs (Alpha Vantage, Polygon, Tiingo) | Violates project constraint: free-tier only | yahoo-finance2 (already installed, covers all needed data) |
| Fetching historical prices from Yahoo for the performance graph | `DepotSnapshot` table already stores `investedCapital` and `marketValue` per date — use it. Fetching external price history to reconstruct what the snapshot already has is redundant and fragile. | Query `DepotSnapshot` directly |
| Prisma `Json` field for watchlist tags | SQLite JSON field support in Prisma 7 is present but has known introspection edge cases (issue #26163, Jan 2025). More importantly, the schema already has a correct normalised Tag model. | Existing `Tag` + `WatchlistTag` junction |
| Tanstack Query / SWR for client-side data fetching | The app uses Next.js App Router with React Server Components — data fetching happens server-side in RSC or Route Handlers. Adding a client-side fetch library adds complexity without benefit at this scale. | RSC + `fetch` in Route Handlers (already the pattern) |

---

## Stack Patterns by Feature

**Performance graph rendering:**
- Source data: `DepotSnapshot` table — server-side Prisma query, pass as serialised prop to client component
- Chart component must be `"use client"` — recharts uses `ResizeObserver` and other browser APIs; it cannot render in RSC
- Pattern: Server Component fetches `DepotSnapshot[]`, passes `data` prop to `<PerformanceChart data={snapshots} />` (Client Component)
- Use `ResponsiveContainer` from recharts for fluid width; wrap in a fixed-height `div` to avoid SSR dimension warnings

**KPI display with graceful N/A:**
- Fetch `FundamentalsCache` server-side alongside holdings
- Helper: `function fmt(val: Decimal | null): string { return val == null ? '—' : val.toFixed(2) }`
- No error boundary needed — null fields are expected and by design

**DCF calculator:**
- Auto-populate inputs from `FundamentalsCache.freeCashFlow` / `sharesOutstanding`
- Load user overrides from `DcfOverride` (merge: override wins over auto)
- Formula runs server-side in a Route Handler or inline in RSC — not in the browser
- Save override on form submit via Server Action or API route; `DcfOverride` upsert via Prisma

**Dividend calendar data refresh:**
- Extend existing nightly cron job (croner) to call `yf.quoteSummary(ticker, { modules: ['calendarEvents', 'summaryDetail'] })` for each ticker in any user's current holdings
- Upsert result into `Dividend` table with `source = "announced"`
- Calendar UI: group `Dividend` records by `exDate` month, filter to held tickers

**Watchlist tag filtering:**
- Prisma query: `db.watchlistEntry.findMany({ where: { userId, tags: { some: { tag: { name: selectedTag } } } }, include: { tags: { include: { tag: true } }, stock: true } })`
- Render tag chips with shadcn `Badge` component; tag toggle triggers RSC re-render via URL search param

---

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| recharts@^3.7.0 | react@19.2.3 | Peer dep explicitly declares `^19.0.0` — confirmed via `npm info recharts peerDependencies` |
| recharts@^3.7.0 | react-dom@19.2.3 | Same peer dep range |
| recharts@^3.7.0 | Next.js 16.1.6 | Must be used in Client Components (`"use client"`); `ResponsiveContainer` requires `ResizeObserver` — do not render in RSC |
| shadcn chart.tsx (generated) | recharts@^3.7.0 | shadcn PR #8486 (official v3 upgrade) is open but unmerged as of 2026-02-25. The generated file may reference some recharts v2 prop names. Since chart.tsx is copy-pasted code (not locked to npm), any v2-specific props can be updated inline. Risk is low — the shadcn chart component is a thin wrapper. |
| yahoo-finance2@^3.13.0 | Node.js (server-side only) | Cannot run in browser (CORS + cookie requirement). Already restricted to server-side in v1.0. `calendarEvents` and `summaryDetail` modules confirmed available in v3. |

---

## Sources

- npm registry `npm info recharts peerDependencies` — recharts 3.7.0 React 19 peer dep confirmed HIGH confidence
- [github.com/recharts/recharts](https://github.com/recharts/recharts) — releases, React 19 support HIGH confidence
- [github.com/shadcn-ui/ui/pull/8486](https://github.com/shadcn-ui/ui/pull/8486) — shadcn recharts v3 PR: open and unmerged as of 2026-02-25 HIGH confidence
- [github.com/gadicc/yahoo-finance2](https://github.com/gadicc/yahoo-finance2) — v3.13.1 released 2026-02-25; `calendarEvents`, `summaryDetail`, `defaultKeyStatistics`, `financialData` modules confirmed HIGH confidence
- [npmtrends.com recharts vs competitors](https://npmtrends.com/@tremor/react-vs-chart.js-vs-d3-vs-echarts-vs-plotly.js-vs-recharts) — download comparison MEDIUM confidence
- Project `/prisma/schema.prisma` — confirms `FundamentalsCache`, `Dividend`, `DepotSnapshot`, `WatchlistEntry`, `Tag`, `DcfOverride`, `WatchlistTag` models already exist HIGH confidence
- Project `/package.json` — confirms all existing dependency versions HIGH confidence

---
*Stack research for: v1.1 Analytics (KPIs, DCF, performance graph, dividend calendar, watchlist)*
*Researched: 2026-02-25*
