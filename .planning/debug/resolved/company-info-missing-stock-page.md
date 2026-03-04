---
status: diagnosed
trigger: "where is the company info? — the section doesn't appear at all on /stocks/[ticker]"
created: 2026-03-04T00:00:00Z
updated: 2026-03-04T00:00:00Z
---

## Current Focus

hypothesis: confirmed — sector/industry are never written to Stock table; description missing for most tickers
test: checked DB contents + writeFundamentalsCache + StockFundamentals interface
expecting: n/a — root cause confirmed
next_action: return diagnosis to caller

## Symptoms

expected: Company info section shows description (with expand/collapse), sector badge, and industry badge
actual: The entire "About" section is invisible — no heading, no badges, no description
errors: none (no crash — conditional render silently hides the section)
reproduction: visit /stocks/MSFT (or any ticker that is not AAPL)
started: always — section was never populated for most tickers; AAPL has a description but no sector/industry

## Eliminated

- hypothesis: ExpandableText component is broken
  evidence: Component code is correct — it renders fine when given a non-empty string
  timestamp: 2026-03-04T00:00:00Z

- hypothesis: Prisma select clause is missing the fields
  evidence: page.tsx line 56 selects `name, sector, industry, currency` from Stock — all correct
  timestamp: 2026-03-04T00:00:00Z

- hypothesis: description is missing from fundamentalsCache query
  evidence: fundamentalsRow is queried with findUnique (no select, returns all fields including description); line 159 reads it correctly
  timestamp: 2026-03-04T00:00:00Z

## Evidence

- timestamp: 2026-03-04T00:00:00Z
  checked: dev.db — Stock table (all 7 rows)
  found: sector=NULL, industry=NULL for every single row (AAPL, MSFT, ATS.VI, POST.VI, MSFU, ADM, APPLE)
  implication: The badges can never render because the data is never there

- timestamp: 2026-03-04T00:00:00Z
  checked: dev.db — FundamentalsCache table
  found: description is non-null only for AAPL (1834 chars); MSFT, ADM, ATS.VI all have NULL description
  implication: The description block only shows for AAPL, and even then the full section still doesn't show sector/industry badges

- timestamp: 2026-03-04T00:00:00Z
  checked: src/lib/stock/provider.ts — StockFundamentals interface
  found: interface has no `sector` or `industry` fields at all
  implication: The data pipeline has no path to carry sector/industry from the Yahoo API response

- timestamp: 2026-03-04T00:00:00Z
  checked: src/lib/stock/yahoo-provider.ts — getFundamentals()
  found: result.assetProfile.longBusinessSummary is mapped to description; result.assetProfile.sector and result.assetProfile.industry are NEVER read
  implication: Yahoo Finance provides sector/industry via assetProfile but the provider silently discards them

- timestamp: 2026-03-04T00:00:00Z
  checked: src/lib/stock/cache.ts — writeFundamentalsCache()
  found: Stock upsert on line 101-105 does `create: { ticker }, update: {}` — it never writes name, sector, industry, currency to the Stock row even when they are available
  implication: Even if sector/industry were added to the fundamentals fetch, the cache layer doesn't write them to the Stock table

- timestamp: 2026-03-04T00:00:00Z
  checked: conditional render on page.tsx line 264
  found: `{(description || stockRow?.sector || stockRow?.industry) && (...)}`
  implication: The whole "About" section is hidden unless at least one of these three values is truthy — since all three are null for most tickers, the section never renders

## Resolution

root_cause: |
  Two gaps in the data pipeline cause the company info section to always be hidden:

  1. `sector` and `industry` are never fetched. The StockFundamentals interface (provider.ts)
     has no sector/industry fields. The Yahoo provider (yahoo-provider.ts) fetches assetProfile
     but only reads longBusinessSummary — it drops sector and industry on the floor.

  2. Even for fields that ARE fetched (description), the Stock table upsert in
     writeFundamentalsCache (cache.ts lines 101-105) always passes `update: {}`, so
     it never writes sector/industry to the Stock table even if they were added.

  Result: stockRow.sector = null, stockRow.industry = null for every ticker.
  For most tickers description is also null (AAPL is the only exception in the dev DB).
  The conditional render on page.tsx line 264 evaluates to false in all cases,
  so the entire "About" section is silently hidden.

fix: not applied (diagnose-only mode)
verification: n/a
files_changed: []
