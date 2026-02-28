# Technology Stack

**Project:** Depot Manager — v2.0 User Experience
**Researched:** 2026-02-27
**Confidence:** HIGH — verified via npm registry, official docs, GitHub

> **Context:** This is a SUBSEQUENT MILESTONE research file. The existing stack (Next.js 16.1.6, React 19.2.3, Prisma 7.4, SQLite, Better Auth, shadcn/ui, yahoo-finance2 v3, date-fns v4, zod v4, react-hook-form v7, recharts 2.15.4, croner) is already installed and validated. This file covers ONLY what needs to change or be added for v2.0.

---

## What Does NOT Need to Change

The existing stack already covers the majority of v2.0 features:

| v2.0 Feature | How Existing Stack Already Handles It |
|---|---|
| Portfolio dashboard (total value, P&L, allocation) | Server-side Prisma aggregate queries across depots; recharts PieChart for allocation already installed |
| Navigation cleanup (remove bottom nav, hamburger only) | shadcn Sheet + lucide-react icons — pure component/layout work, no new libraries |
| Transaction editing / correction | react-hook-form + existing API routes; edit is a form pre-populated from the transaction record |
| Multi-row transaction entry (`useFieldArray`) | react-hook-form `useFieldArray` is already in the installed `react-hook-form@7.71.2` — no new package |
| Quick-add repeat mode | State flag in existing form component; no new library |
| Valuation loading bug fix | Code-level fix in SWR-style caching logic; no new library |
| DCF sensitivity table (matrix render) | Pure TypeScript computation + shadcn Table — recharts not needed for a grid |
| Watchlist "In Depot" indicator | Prisma query joining WatchlistEntry against Transaction holdings; pure data layer |
| Sparklines (rendering) | recharts LineChart with hidden axes — already installed; see "Recharts Upgrade" section below |

---

## Recommended Stack Additions

### 1. Recharts Upgrade: 2.15.4 → 3.7.0

**This is the only package version bump needed.**

| Package | Current | Target | Why |
|---------|---------|--------|-----|
| recharts | 2.15.4 | 3.7.0 | Required for correct React 19 peer dependency (`^19.0.0` explicit). v2.x lists React 16-18 as peer dep. v3 also removes the `react-smooth` and `recharts-scale` third-party deps, reducing bundle size. The sparkline pattern (LineChart + hidden XAxis/YAxis) works identically in both versions — no API changes to `LineChart`, `Line`, `XAxis`, `YAxis` for the hidden-axes use case. |

**Migration risk: LOW.** The 3.0 migration guide states: "We tried to keep the changes to minimum so the migration should be easy." Breaking changes affect: (a) `<Customized />` components that consumed internal `CategoricalChartState`, (b) `accessibilityLayer` now defaults to `true`. Neither applies to the current codebase — the existing AreaChart/ComposedChart usage doesn't use `<Customized />` or explicit `accessibilityLayer={false}`. Verify by running `next build` after upgrade.

### 2. PapaParse — CSV Import/Export

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| papaparse | 5.5.3 | Parse uploaded CSV files (import) and serialize transaction arrays to CSV strings (export) | Industry-standard CSV parser for JavaScript. Zero dependencies. RFC 4180 compliant. Handles quoted fields, escaped commas, type coercion, and malformed rows gracefully. Browser `FileReader` integration is built in. 14M weekly downloads. TypeScript types via `@types/papaparse`. |
| @types/papaparse | 5.5.2 | TypeScript type definitions for papaparse | Separate `@types` package (papaparse ships without bundled types). Latest version matches papaparse 5.5.x API surface. |

**Why not `react-papaparse`:** The React wrapper adds no value for this use case — import happens in a route handler (server-side, no browser FileReader) and export is a simple `Papa.unparse()` call. The wrapper's last release was 2 years ago. Use `papaparse` directly.

**Why not Node.js built-in CSV:** No built-in CSV parser in Node.js. Manual split-on-comma breaks on quoted fields with commas in values (stock names, notes). PapaParse is the correct solution.

### 3. Frankfurter API — FX Rates for Multi-Currency Dividends

| Technology | Type | Purpose | Why |
|------------|------|---------|-----|
| Frankfurter (`https://api.frankfurter.dev`) | External HTTP API (no npm package) | Convert dividend amounts from stock currency to depot base currency | Completely free, no API key, no rate limits. Backed by European Central Bank reference rates. Updated daily ~16:00 CET. Supports `/v1/latest?from=USD&to=EUR` for spot rates and `/v1/YYYY-MM-DD?from=X&to=Y` for historical rates on the dividend pay date. 30+ major currencies — sufficient for global equities. Fetched server-side in the existing croner nightly job or on-demand in route handlers. |

**Why not `fawazahmed0/exchange-api`:** CDN-served from jsDelivr/Cloudflare Pages with 200+ currencies and no auth. Technically more currencies, but requires fallback logic between two CDN endpoints — adds implementation complexity. Frankfurter is simpler (single endpoint, institutional source), has been stable since ECB launched it, and covers all currencies needed for global equity markets.

**Why not Open Exchange Rates / ExchangeRate-API:** Require API key registration even on free tier. Adds a secret to manage and a registration dependency. Frankfurter requires nothing.

**Why not Yahoo Finance FX (via yahoo-finance2 `quote("EURUSD=X")`):** Works but returns FX as a "stock quote" — fragile parsing, not designed for bulk currency conversion. Frankfurter is the clean, purpose-built solution.

---

## Installation

```bash
# Upgrade recharts (React 19 peer dep + reduced bundle)
npm install recharts@3.7.0

# CSV parsing library
npm install papaparse

# TypeScript types for papaparse (dev dependency)
npm install -D @types/papaparse
```

Frankfurter requires no npm package — it is called via `fetch()` in server-side code:

```typescript
// Server-side FX rate fetch (route handler or cron job)
const res = await fetch(
  `https://api.frankfurter.dev/v1/latest?from=${fromCurrency}&to=${toCurrency}`
);
const { rates } = await res.json();
const rate: number = rates[toCurrency];
```

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| CSV parsing | papaparse 5.5 | csv-parse (Node.js stream) | csv-parse is server-only; papaparse works in both browser and Node, enabling client-side preview before upload. csv-parse also lacks browser FileReader integration. |
| CSV parsing | papaparse 5.5 | Manual String.split() | Breaks on quoted fields containing commas (e.g., `"Berkshire Hathaway, Inc.",BRK-B`). Never hand-roll CSV parsing. |
| FX rates | Frankfurter (no key) | Open Exchange Rates | Requires API key registration; adds secret management overhead. |
| FX rates | Frankfurter (no key) | Yahoo Finance EURUSD=X quote | Not designed for currency conversion — fragile, returns FX as stock quote with bid/ask spread |
| FX rates | Frankfurter (no key) | fawazahmed0 CDN API | 200+ currencies but requires dual-CDN fallback logic; overkill for 30 major currencies needed |
| Sparklines | recharts (already installed) | react-sparklines | Adds a dependency for something recharts already handles with `<LineChart>` + `hide` props on axes |
| Sparklines | recharts (already installed) | victory-chart | ~300 kB; recharts already installed — no reason to add a second charting library |
| Multi-row form | react-hook-form useFieldArray (already installed) | Tanstack Table editable rows | TanStack Table is a headless table library; using it for form entry adds complexity. useFieldArray is the correct tool — it's already in the project. |
| recharts version | 3.7.0 | Stay on 2.15.4 | v2 lists React 16-18 as peer dep; React 19 is installed. Works in practice but technically wrong peer dep resolution. v3 is the correct version for this React version. |

---

## Stack Patterns by Feature

### Sparklines (holdings table, watchlist, dashboard)

Sparklines use the already-installed recharts `LineChart`. No new component library needed.

```tsx
// Client Component — recharts cannot render in RSC
"use client"
import { LineChart, Line, ResponsiveContainer } from "recharts";

interface SparklineProps {
  data: { close: number }[];  // 30-day daily closes from PriceCache
  positive: boolean;
}

export function Sparkline({ data, positive }: SparklineProps) {
  return (
    <ResponsiveContainer width={80} height={28}>
      <LineChart data={data}>
        <Line
          type="monotone"
          dataKey="close"
          stroke={positive ? "#22c55e" : "#ef4444"}
          dot={false}
          strokeWidth={1.5}
        />
        {/* No XAxis, YAxis, Tooltip, CartesianGrid — pure sparkline */}
      </LineChart>
    </ResponsiveContainer>
  );
}
```

**Data source:** `PriceCache` table already has daily OHLCV rows per ticker. Fetch last 30 days with a Prisma query — no Yahoo Finance call at render time. Cache is already populated by the nightly refresh job.

### CSV Import (transaction upload)

```typescript
// Route Handler: POST /api/depots/[depotId]/transactions/import
import Papa from "papaparse";

export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get("file") as File;
  const text = await file.text();

  const { data, errors } = Papa.parse(text, {
    header: true,        // use first row as column names
    skipEmptyLines: true,
    dynamicTyping: true, // auto-convert numbers
  });

  // Validate each row against transaction schema (zod)
  // Upsert valid rows; return errors for invalid rows
}
```

### CSV Export (transaction download)

```typescript
// Route Handler: GET /api/depots/[depotId]/transactions/export
import Papa from "papaparse";

export async function GET(req: Request, { params }) {
  const transactions = await db.transaction.findMany({
    where: { depotId: params.depotId },
    orderBy: { date: "asc" },
  });

  const csv = Papa.unparse(transactions.map(formatForExport));

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="transactions-${params.depotId}.csv"`,
    },
  });
}
```

No streaming needed — transaction counts for a personal depot are small (hundreds to low thousands). Buffer the whole CSV in memory and return it as a single Response.

### Multi-Currency Dividends (FX conversion)

```typescript
// Nightly cron or on-demand route handler
async function convertDividendToDepotCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  date: string   // YYYY-MM-DD — use historical rate on ex-date
): Promise<number> {
  if (fromCurrency === toCurrency) return amount;

  const res = await fetch(
    `https://api.frankfurter.dev/v1/${date}?from=${fromCurrency}&to=${toCurrency}`
  );
  const { rates } = await res.json();
  return amount * rates[toCurrency];
}
```

Cache FX rates in the existing `PriceCache` table or a lightweight in-process Map to avoid redundant Frankfurter calls for the same currency pair + date.

### Multi-Row Transaction Entry (`useFieldArray`)

No new library. `useFieldArray` is part of `react-hook-form@7` already installed:

```tsx
const { fields, append, remove } = useFieldArray({
  control,
  name: "transactions",
});
```

Render one table row per `field`, with columns: date, type, ticker, quantity, price, fees, currency. Tab key advances between cells. "Add row" button calls `append({...defaultValues})`. Submit validates all rows at once via zod schema on the array.

### DCF Sensitivity Table

Pure TypeScript + shadcn `Table`. No recharts. Generate a matrix of intrinsic values by iterating `growthRate` × `discountRate` combinations using the existing DCF formula function. Highlight the cell matching the user's current DCF settings.

---

## No-Add List

The following were evaluated and explicitly excluded:

| Library | Reason Not Added |
|---------|-----------------|
| `react-papaparse` | Wrapper around papaparse; 2 years unmaintained; adds no value over direct papaparse usage |
| `@tanstack/react-table` | useFieldArray + shadcn Table covers the multi-row form; TanStack Table is for read-only data grids, not form entry |
| `currency.js` or `dinero.js` | Multi-currency is FX conversion math, not currency formatting. Existing `Intl.NumberFormat` + Decimal.js (via Prisma) is sufficient. |
| `react-dropzone` | Shadcn's built-in `<input type="file">` with a styled wrapper is sufficient for single-file CSV upload. react-dropzone adds bundle weight for a one-feature input. |
| Any new data fetching library (SWR, Tanstack Query) | App uses Next.js App Router with RSC + route handlers. The existing SWR-style cache (`getCachedQuoteSWR`) is bespoke and working. No client-side fetch library needed. |
| `mathjs` or `financial.js` | DCF and FX math is simple arithmetic. No library justified. |
| `xlsx` / `SheetJS` | Excel (XLSX) format not in scope — CSV only. SheetJS is ~500 kB. |

---

## Version Compatibility Matrix

| Package | Version | React 19 Compatible | Next.js 16 Compatible | Notes |
|---------|---------|--------------------|-----------------------|-------|
| recharts | 3.7.0 | YES (explicit `^19.0.0` peer dep) | YES (Client Components only) | Must use `"use client"` directive; cannot render in RSC |
| papaparse | 5.5.3 | YES (no React dependency) | YES (works in both server route handlers and client components) | Use in route handler for import; `Papa.unparse()` for export |
| @types/papaparse | 5.5.2 | n/a | n/a | Dev-only type definitions |
| Frankfurter API | n/a | n/a | YES (server-side fetch only) | Never call from client — no CORS headers on Frankfurter |

---

## Sources

- npm registry `npm info recharts version` — confirmed 3.7.0 is latest stable (HIGH confidence)
- [github.com/recharts/recharts/wiki/3.0-migration-guide](https://github.com/recharts/recharts/wiki/3.0-migration-guide) — breaking changes assessed (HIGH confidence)
- npm registry `npm info papaparse version` — confirmed 5.5.3 latest (HIGH confidence)
- npm registry `npm info @types/papaparse version` — confirmed 5.5.2 latest (HIGH confidence)
- [papaparse.com/docs](https://www.papaparse.com/docs) — `header`, `skipEmptyLines`, `dynamicTyping` options confirmed (HIGH confidence)
- [frankfurter.dev](https://frankfurter.dev) — free, no key, ECB-backed, `/v1/latest` and `/v1/YYYY-MM-DD` endpoints confirmed (HIGH confidence)
- [github.com/fawazahmed0/exchange-api](https://github.com/fawazahmed0/exchange-api) — evaluated and deprioritized vs Frankfurter (MEDIUM confidence)
- [react-hook-form.com/docs/usefieldarray](https://react-hook-form.com/docs/usefieldarray) — `useFieldArray` API confirmed in v7 (HIGH confidence)
- [jsr.io/@gadicc/yahoo-finance2/doc/modules/historical](https://jsr.io/@gadicc/yahoo-finance2/doc/modules/historical) — `historical` module params: `period1`, `period2`, `interval: "1d"` confirmed (HIGH confidence)
- Project `/package.json` — all existing dependency versions (HIGH confidence)
- Project `/prisma/schema.prisma` — confirmed `PriceCache`, `Transaction`, `Dividend`, `DepotSnapshot` models (HIGH confidence)

---

*Stack research for: v2.0 User Experience (dashboard, sparklines, CSV import/export, multi-row form, multi-currency dividends, DCF sensitivity)*
*Researched: 2026-02-27*
