---
phase: 08-dividend-calendar
status: passed
verified: 2026-02-27
requirements: [DIVS-01, DIVS-02]
---

# Phase 8: Dividend Calendar — Verification

## Phase Goal
Users see a dividend calendar of upcoming ex-dates and estimated payouts for all stocks currently held in their depots.

## Success Criteria Verification

### SC-1: Dividend calendar page lists upcoming ex-dividend dates and estimated payout amounts
**Status: PASSED**

Evidence:
- `/dividends` RSC page (`src/app/(app)/dividends/page.tsx`) authenticates user, queries all transactions from owned depots, computes holdings via `computeHoldings`, then queries `prisma.dividend.findMany` for announced rows within -30/+90 day window
- Payout computed as `shares.times(d.amount)` where amount is `dividendRate / 4` (quarterly estimate)
- Table columns: Stock (ticker + name), Ex-Date (formatted via date-fns), Est. Payout (with per-share breakdown annotation)
- Past entries (last 30 days) rendered dimmed with `opacity-50` and `text-muted-foreground`
- Empty state: "No upcoming dividends in the next 3 months."

### SC-2: Tickers with no calendar data are silently omitted
**Status: PASSED**

Evidence:
- `fetchAndUpsertCalendarEvents` in `src/lib/stock/dividend-events.ts` has guard at line 47: `if (!exDate || !dividendRate || !currency) return;`
- FailedYahooValidationError handled gracefully (partial data still extracted)
- Network errors return silently (no error, no row)
- No empty rows, no error states in UI — only rows with valid data appear

## Requirement Traceability

| Requirement | Plan | Verified | Notes |
|-------------|------|----------|-------|
| DIVS-01 | 08-01, 08-02 | PASSED | Data pipeline fetches and upserts; UI page displays with payout computation |
| DIVS-02 | 08-01, 08-02 | PASSED | Silent skip guard in helper; no empty rows in table |

## Must-Haves Check (Plan 08-01)

| Must-Have | Verified | File/Line |
|-----------|----------|-----------|
| Nightly job fetches calendarEvents + summaryDetail | PASSED | `src/jobs/refresh-stock-cache.ts:41` calls `fetchAndUpsertCalendarEvents` |
| Missing exDate/dividendRate silently skipped | PASSED | `src/lib/stock/dividend-events.ts:47` guard clause |
| Manual refresh re-fetches for user's held tickers | PASSED | `src/app/api/dividends/refresh/route.ts` POST handler |
| `fetchAndUpsertCalendarEvents` exported | PASSED | `src/lib/stock/dividend-events.ts:14` |
| Nightly job imports and calls helper | PASSED | `src/jobs/refresh-stock-cache.ts:4,41` |
| POST /api/dividends/refresh exports POST | PASSED | `src/app/api/dividends/refresh/route.ts:6` |

## Must-Haves Check (Plan 08-02)

| Must-Have | Verified | File/Line |
|-----------|----------|-----------|
| User sees table of upcoming ex-dates and payouts | PASSED | `src/app/(app)/dividends/page.tsx` + `src/components/dividend-calendar-table.tsx` |
| Past dividends dimmed, upcoming normal | PASSED | `dividend-calendar-table.tsx:77` opacity-50 for isPast |
| No empty rows for missing data | PASSED | Only rows with valid Dividend data from DB query appear |
| Empty state message | PASSED | `dividend-calendar-table.tsx:60` "No upcoming dividends in the next 3 months." |
| Nav item in sidebar and mobile nav | PASSED | `app-shell.tsx:18`, `mobile-nav.tsx:11` |
| Manual refresh triggers re-fetch | PASSED | `dividend-calendar-table.tsx:32-39` fetch POST + router.refresh() |

## Artifact Verification

| Artifact | Exists | Min Lines | Exports |
|----------|--------|-----------|---------|
| `src/lib/stock/dividend-events.ts` | YES | 74 | fetchAndUpsertCalendarEvents |
| `src/app/api/dividends/refresh/route.ts` | YES | 38 | POST |
| `src/app/(app)/dividends/page.tsx` | YES | 75 (>50) | DividendsPage (default) |
| `src/components/dividend-calendar-table.tsx` | YES | 111 (>40) | DividendCalendarTable, DividendRow |
| `src/components/app-shell.tsx` | YES | contains "dividends" | CalendarDays nav item |
| `src/components/mobile-nav.tsx` | YES | contains "dividends" | CalendarDays nav item |

## Key Links Verification

| From | To | Via | Present |
|------|----|-----|---------|
| refresh-stock-cache.ts | dividend-events.ts | import fetchAndUpsertCalendarEvents | YES |
| refresh/route.ts | dividend-events.ts | import fetchAndUpsertCalendarEvents | YES |
| dividend-events.ts | prisma.dividend | upsert announced row | YES |
| dividends/page.tsx | prisma.dividend | findMany with window filter | YES |
| dividends/page.tsx | holdings.ts | computeHoldings | YES |
| dividends/page.tsx | dividend-calendar-table.tsx | renders DividendCalendarTable | YES |
| dividend-calendar-table.tsx | /api/dividends/refresh | fetch POST for manual refresh | YES |

## TypeScript Compilation

`npx tsc --noEmit` passes with no new errors (pre-existing `.next/types/validator.ts` error unrelated to Phase 8).

## Summary

Phase 8 fully satisfies both success criteria and all requirements (DIVS-01, DIVS-02). The dividend calendar is complete with data pipeline, UI, and navigation wiring.
