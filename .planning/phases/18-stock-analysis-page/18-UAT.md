---
status: resolved
phase: 18-stock-analysis-page
source: 18-01-SUMMARY.md, 18-02-SUMMARY.md, 18-03-SUMMARY.md
started: 2026-03-04T22:00:00Z
updated: 2026-03-04T23:00:00Z
---

## Current Test
<!-- OVERWRITE each test - shows where we are -->

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Kill any running dev server. Run `npm run dev` from scratch. Server boots without errors, database migrations are applied, and navigating to the app homepage loads successfully with live data.
result: pass

### 2. Sidebar Navigation Shows "Stocks"
expected: Sidebar shows "Stocks" with a BarChart2 icon instead of the old "DCF" / "Calculator" entry. Clicking it navigates to /stocks.
result: pass

### 3. Stocks Landing Page
expected: Navigating to /stocks shows a page with a ticker search input. Typing a ticker (e.g., "AAPL") shows search results, and selecting one navigates to /stocks/AAPL.
result: issue
reported: "no, the search doesnt work"
severity: major

### 4. DCF Redirect
expected: Navigating to /dcf redirects permanently to /stocks. Navigating to /dcf/AAPL redirects permanently to /stocks/AAPL.
result: pass

### 5. Holdings & Watchlist Links
expected: In the holdings table and watchlist table, clicking a ticker symbol navigates to /stocks/[ticker] (not /dcf/[ticker]).
result: pass

### 6. Stock Page Layout
expected: /stocks/[ticker] shows four sections: (1) header with ticker, company name, price, daily change; (2) price chart; (3) fundamentals card; (4) company info with sector/industry badges; and an embedded DCF calculator below.
result: issue
reported: "pass, but the chart line is not shown"
severity: minor

### 7. Price Chart Range Selectors
expected: Price chart displays with area (price) and bars (volume). Seven range selector buttons (1M, 3M, 6M, 1Y, 5Y, 10Y, Total) switch the displayed range. Hovering shows a crosshair tooltip with date, price, and volume. Range change shows a green/red summary of price movement.
result: issue
reported: "all works, but the line is not shown in the graph"
severity: minor

### 8. Fundamentals Card KPIs
expected: Fundamentals card displays up to 9 KPIs (P/E, EPS, market cap, etc.) in a responsive grid. Null values show em-dash. Card shows "Updated X ago" timestamp.
result: pass

### 9. Company Description Expand/Collapse
expected: For stocks with long descriptions (>300 chars), the company info section shows truncated text with a "Show more" link. Clicking expands to full text with "Show less" to collapse.
result: issue
reported: "where is the company info?"
severity: major

### 10. Position Card (Owned Stock)
expected: For a ticker you hold positions in, a position card appears showing per-depot breakdown: quantity, average cost, market value, and P&L. P&L is green for gains, red for losses. If you don't hold the stock, no position card appears.
result: pass

### 11. Watchlist Toggle
expected: If the ticker is on your watchlist, an Eye icon badge is shown. Clicking it removes from watchlist. If not on watchlist, a button allows adding it. Toggle updates without page reload.
result: pass

### 12. Buy Button
expected: Clicking the Buy button opens the Add Transaction dialog pre-filled with the current ticker and price. For multi-depot users, a depot selector dropdown appears. Submitting creates a new transaction.
result: pass

## Summary

total: 12
passed: 8
issues: 4
pending: 0
skipped: 0

## Gaps

- truth: "Typing a ticker on /stocks shows search results and selecting one navigates to /stocks/[ticker]"
  status: resolved
  reason: "User reported: no, the search doesnt work"
  severity: major
  test: 3
  root_cause: "useState used instead of useRef for debounce timer in both stocks/page.tsx and ticker-search.tsx. Stale closure prevents clearTimeout from working, and setState triggers spurious re-renders that hide the dropdown."
  artifacts:
    - path: "src/app/(app)/stocks/page.tsx"
      issue: "Line 20: useState instead of useRef for debounce timer"
    - path: "src/components/ticker-search.tsx"
      issue: "Line 24: same useState misuse for debounce timer"
  missing:
    - "Change useState to useRef for debounce timer in both files"
    - "Change debounceRef[0]/debounceRef[1] to debounceRef.current"
  debug_session: ".planning/debug/stocks-landing-search-broken.md"
- truth: "Price chart displays with area (price line) visible on the stock page"
  status: resolved
  reason: "User reported: pass, but the chart line is not shown"
  severity: minor
  test: 6
  root_cause: "hsl(var(--chart-1)) wraps an oklch() value, producing invalid CSS hsl(oklch(...)). SVG stroke/stopColor silently drops invalid colors, making the Area line and gradient fill invisible."
  artifacts:
    - path: "src/components/stock-price-chart.tsx"
      issue: "Lines 206, 211, 257: hsl() wrapper around oklch CSS variable"
    - path: "src/app/globals.css"
      issue: "Lines 70, 104: --chart-1 is oklch(), not HSL channels"
  missing:
    - "Use var(--chart-1) directly instead of hsl(var(--chart-1)) in gradient stopColor and Area stroke"
  debug_session: ""
- truth: "Price chart area line is visible when switching ranges and interacting with the chart"
  status: resolved
  reason: "User reported: all works, but the line is not shown in the graph"
  severity: minor
  test: 7
  root_cause: "Same root cause as test 6 — hsl(var(--chart-1)) wrapping oklch() value"
  artifacts:
    - path: "src/components/stock-price-chart.tsx"
      issue: "Lines 206, 211, 257: hsl() wrapper around oklch CSS variable"
  missing:
    - "Same fix as test 6"
  debug_session: ""
- truth: "Company info section with description, sector/industry badges, and expand/collapse is visible on the stock page"
  status: resolved
  reason: "User reported: where is the company info?"
  severity: major
  test: 9
  root_cause: "sector and industry are never extracted from Yahoo Finance assetProfile response. StockFundamentals interface lacks these fields. Stock upsert in cache.ts has empty update:{}, never writes sector/industry. Page guard (description || sector || industry) evaluates to false for most tickers."
  artifacts:
    - path: "src/lib/stock/provider.ts"
      issue: "StockFundamentals interface missing sector and industry fields"
    - path: "src/lib/stock/yahoo-provider.ts"
      issue: "assetProfile.sector and .industry fetched but never mapped to return value"
    - path: "src/lib/stock/cache.ts"
      issue: "Lines 101-105: Stock upsert update:{} never writes sector/industry"
  missing:
    - "Add sector and industry to StockFundamentals interface"
    - "Map assetProfile.sector and .industry in yahoo-provider.ts"
    - "Write sector and industry to Stock table in cache.ts upsert"
  debug_session: ".planning/debug/company-info-missing-stock-page.md"
