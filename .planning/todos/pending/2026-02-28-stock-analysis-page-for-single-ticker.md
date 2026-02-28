---
created: 2026-02-28T00:00:00Z
title: Stock analysis page for a single ticker
area: ui
files:
  - src/app/(app)/watchlist/page.tsx
  - src/app/(app)/depots/[id]/page.tsx
  - src/app/api/stocks/[ticker]/route.ts
  - src/components/watchlist-table.tsx
  - src/components/holdings-table.tsx
---

## Problem

There is no dedicated per-stock analysis page. Users cannot drill into a single ticker to see a holistic view combining price history, fundamentals, valuation, and news — they must visit external sites. The app has DCF per ticker (`/dcf/[ticker]`) but no unified stock analysis view.

## Solution

Create a new route `/stocks/[ticker]` that serves as a comprehensive single-stock analysis page, accessible by clicking any ticker from the watchlist or holdings tables.

### Page sections:
1. **Price chart + history** — line/candlestick chart with selectable time ranges (1M, 3M, 1Y, 5Y)
2. **Fundamentals / financials** — key metrics: P/E, EPS, revenue, earnings history, balance sheet summary
3. **DCF valuation** — embed or link to the existing DCF calculator (`/dcf/[ticker]`) pre-loaded for the ticker
4. **News / analyst ratings** — recent news feed and/or analyst consensus (buy/hold/sell, price targets)

### Entry points:
- Watchlist table: ticker/name is clickable → navigates to `/stocks/[ticker]`
- Holdings table in depot view: ticker/name is clickable → navigates to `/stocks/[ticker]`

### Data sources:
- Price history and fundamentals: extend existing `src/app/api/stocks/[ticker]/route.ts` or add new API routes
- News/analyst data: likely requires a new external data provider integration
