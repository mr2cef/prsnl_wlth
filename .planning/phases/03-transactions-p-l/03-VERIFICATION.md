---
phase: 03-transactions-p-l
verified: 2026-02-24T22:22:00Z
status: passed
score: 13/13 must-haves verified
re_verification: false
human_verification:
  - test: "Log a BUY transaction in the browser, verify holdings table shows correct quantity and avgCost"
    expected: "AAPL 10 shares at avgCost = (qty*price+fees)/qty, e.g. 10@180+5fee = 180.5000"
    why_human: "Visual rendering and page refresh behavior cannot be verified programmatically"
  - test: "Log a SELL transaction in the browser, verify qty decreases but avgCost is unchanged"
    expected: "avgCost stays same as before the SELL; only quantity and totalCost change"
    why_human: "WACB correctness in live UI requires browser interaction to confirm"
  - test: "Submit the Add Transaction form with empty fields"
    expected: "Validation error messages appear for required fields without page reload"
    why_human: "Form validation UX requires interactive browser testing"
  - test: "Visit depot page with no transactions"
    expected: "Both tables show empty-state messages, no broken layout or JS errors"
    why_human: "Empty-state rendering requires browser inspection"
---

# Phase 3: Transactions & P&L Verification Report

**Phase Goal:** Users can log buy and sell transactions and the app correctly calculates their current holdings, average cost basis, and P&L from the transaction log
**Verified:** 2026-02-24T22:22:00Z
**Status:** PASSED
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | User can log a buy or sell transaction with ticker, date, quantity, price, and currency for any depot they own | VERIFIED | `POST /api/depots/[id]/transactions` exists with full Zod validation on all required fields; `AddTransactionDialog` POSTs to this endpoint on submit |
| 2 | After logging transactions, the app displays current holdings per depot with correct quantity, average cost basis, and unrealized P&L derived by replaying the transaction log | VERIFIED | Depot page calls `computeHoldings(transactions)`, derives P&L via `currentPrice.minus(avgCost).times(quantity)`, serializes to `HoldingsTable` |
| 3 | User can view the full transaction history for a depot in chronological order | VERIFIED | `GET /api/depots/[id]/transactions` returns transactions `orderBy: { date: 'asc' }`; depot page passes `transactionRows` to `TransactionHistory`; `GET` endpoint also returns `orderBy: date asc` |

**Score:** 3/3 success criteria verified

---

### Plan 03-01 Must-Haves: WACB Engine

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | computeHoldings replays BUY transactions and returns correct quantity and weighted average cost | VERIFIED | Tests: "single BUY with fees", "two BUYs compute weighted average" — 8/8 tests pass |
| 2 | computeHoldings handles a SELL by reducing quantity while keeping avgCost unchanged | VERIFIED | Test: "partial SELL reduces quantity, keeps avgCost unchanged" — passes |
| 3 | computeHoldings fully closes a position on a complete SELL and excludes it from results | VERIFIED | Test: "complete SELL closes position and removes ticker from result map" — passes; `holdings.delete(ticker)` confirmed in source |
| 4 | computeHoldings is defensive against SELL-without-prior-BUY (no crash, no negative qty) | VERIFIED | Tests: "SELL with no prior BUY is skipped defensively", "oversell is skipped defensively" — both pass |
| 5 | computeHoldings includes fees in effective cost per share | VERIFIED | Algorithm: `effectiveCostPerShare = (qty * price + fees) / qty`; test "single BUY with fees" asserts avgCost=100.50 for 10@100+5fee |

**Score:** 5/5 truths verified

### Plan 03-02 Must-Haves: Transaction API

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | Authenticated depot owner or write-share holder can POST a new transaction and receive 201 | VERIFIED | `canWrite()` helper checks `ownerId OR shares.write`; POST returns `status: 201` on success |
| 2 | POST validates ticker, type, date, quantity, price, fees, currency | VERIFIED | `CreateTransactionSchema` with `z.string().min(1).max(20)`, `z.enum(['BUY','SELL'])`, date regex, `z.coerce.number().positive()`, `z.string().length(3)` |
| 3 | POST upserts Stock FK before creating Transaction | VERIFIED | `await prisma.stock.upsert({ where: { ticker }, create: { ticker }, update: {} })` on line 136 |
| 4 | Authenticated depot member (owner, public, any share) can GET the transaction history ordered by date ASC | VERIFIED | `canRead()` checks `ownerId OR isPublic OR shares.any`; `findMany({ orderBy: { date: 'asc' } })` |
| 5 | Decimal fields in API responses are serialized as strings (not silently dropped) | VERIFIED | `serializeRow()` uses `JSON.stringify` replacer: `v instanceof Prisma.Decimal ? v.toString() : v` |
| 6 | Unauthenticated requests return 401; non-member depot access returns 404 | VERIFIED | GET and POST both check session → 401; `canRead`/`canWrite` failures → 404 |

**Score:** 6/6 truths verified

### Plan 03-03 Must-Haves: Depot Page UI

| # | Truth | Status | Evidence |
|---|-------|--------|---------|
| 1 | Depot page shows a holdings table with quantity, average cost, current price, unrealized P&L for each held ticker | VERIFIED | `page.tsx` builds `holdingsDisplay` array with all fields; `HoldingsTable` renders Ticker, Qty, Avg Cost, Current Price, Unrealized P&L, P&L % columns |
| 2 | Depot page shows a transaction history table with all transactions in chronological order | VERIFIED | `transactionRows` built from ASC-sorted transactions; `TransactionHistory` renders Date, Ticker, Type, Qty, Price, Fees, Currency, Notes |
| 3 | Add Transaction button opens a dialog with a form for ticker, type, date, quantity, price, fees, currency | VERIFIED | `AddTransactionDialog` renders Dialog with all 7 required fields plus optional notes |
| 4 | Submitting the add-transaction form creates the transaction and refreshes the page without full reload | VERIFIED | `onSubmit` calls `fetch()` POST, then `setOpen(false)`, `form.reset()`, `router.refresh()` |
| 5 | Holdings show N/A for current price and P&L when stock quote is unavailable (graceful degradation) | VERIFIED | `currentPriceDecimal = quote?.price != null ? ... : null`; `HoldingsTable` renders `<span className="text-muted-foreground">N/A</span>` when null |
| 6 | Empty states are handled gracefully | VERIFIED | `HoldingsTable`: "No holdings yet. Add your first transaction above." when `holdings.length === 0`; `TransactionHistory`: "No transactions yet." |

**Score (03-03):** 6/6 truths verified (but 4 items require human verification — see section below)

---

## Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/lib/holdings.ts` | Pure WACB computation function, Holding + TxnInput interfaces | VERIFIED | 101 lines; exports `computeHoldings`, `Holding`, `TxnInput` |
| `src/lib/__tests__/holdings.test.ts` | Test coverage for all WACB cases, min 60 lines | VERIFIED | 112 lines; 8 test cases, all passing |
| `src/app/api/depots/[id]/transactions/route.ts` | GET + POST transaction endpoints | VERIFIED | 161 lines; exports `GET` and `POST` |
| `src/components/holdings-table.tsx` | Holdings display component | VERIFIED | 109 lines; exports `HoldingsTable` |
| `src/components/transaction-history.tsx` | Transaction history display component | VERIFIED | 88 lines; exports `TransactionHistory` |
| `src/components/add-transaction-dialog.tsx` | Dialog form for adding BUY/SELL transactions | VERIFIED | 318 lines; exports `AddTransactionDialog` |
| `src/app/(app)/depots/[id]/page.tsx` | Depot page Server Component with holdings + history | VERIFIED | 169 lines; wires all three components |
| `src/components/ui/table.tsx` | shadcn/ui Table component | VERIFIED | File exists |
| `src/components/ui/select.tsx` | shadcn/ui Select component | VERIFIED | File exists |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/lib/holdings.ts` | `Prisma.Decimal` | `import from @/generated/prisma/client` | WIRED | Line 1: `import { Prisma } from '@/generated/prisma/client'`; used throughout for `.times()`, `.plus()`, etc. |
| `src/lib/__tests__/holdings.test.ts` | `src/lib/holdings.ts` | `import computeHoldings` | WIRED | Line 2: `import { computeHoldings } from '../holdings'` |
| `src/app/api/depots/[id]/transactions/route.ts` | `prisma.transaction.create` | POST handler DB write | WIRED | Line 142: `await prisma.transaction.create(...)` |
| `src/app/api/depots/[id]/transactions/route.ts` | `prisma.stock.upsert` | FK guard before transaction create | WIRED | Line 136: `await prisma.stock.upsert({ where: { ticker }, create: { ticker }, update: {} })` |
| `src/app/api/depots/[id]/transactions/route.ts` | `Prisma.Decimal` | serialization replacer in Response | WIRED | Line 27: `v instanceof Prisma.Decimal ? v.toString() : v` |
| `src/app/(app)/depots/[id]/page.tsx` | `src/lib/holdings.ts` | `computeHoldings()` called with sorted transactions | WIRED | Line 9 import; Line 56: `const holdingsMap = computeHoldings(transactions)` |
| `src/app/(app)/depots/[id]/page.tsx` | `src/lib/stock/service.ts` | `getCachedQuote()` called in parallel for each held ticker | WIRED | Line 10 import; Line 60: `const quotes = await Promise.all(tickers.map((t) => getCachedQuote(t)))` |
| `src/components/add-transaction-dialog.tsx` | `/api/depots/[id]/transactions` | fetch POST on form submit | WIRED | Line 99: `` fetch(`/api/depots/${depotId}/transactions`, { method: 'POST', ... }) `` |
| `src/app/(app)/depots/[id]/page.tsx` | `src/components/holdings-table.tsx` | props with serialized holding display data | WIRED | Line 12 import; Line 157: `<HoldingsTable holdings={holdingsDisplay} />` |

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|---------|
| TXN-01 | 03-02, 03-03 | User can log buy/sell transactions (ticker, date, quantity, price, currency) | SATISFIED | POST endpoint with Zod validation; AddTransactionDialog form with all required fields |
| TXN-02 | 03-01, 03-03 | App calculates current holdings, average cost basis, and P&L from the transaction log | SATISFIED | `computeHoldings()` WACB engine with 8/8 tests passing; depot page computes P&L via Prisma.Decimal arithmetic |
| TXN-03 | 03-02, 03-03 | User can view transaction history per depot | SATISFIED | GET endpoint returns date-ASC ordered history; `TransactionHistory` component renders full history table |

All 3 phase requirements satisfied. No orphaned requirements — REQUIREMENTS.md maps TXN-01, TXN-02, TXN-03 to Phase 3 and all three are claimed by the plans.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/components/add-transaction-dialog.tsx` | 147, 172, 212, 231, 253, 270, 296 | `placeholder=` attributes | Info | HTML input placeholder text — not code stubs, expected UI pattern |

No blockers or warnings found. The placeholder matches are HTML input attributes, not implementation stubs.

---

## Test Results

```
pnpm vitest run src/lib/__tests__/holdings.test.ts

RUN  v4.0.18  /home/martin/prsnl_wlth

✓ src/lib/__tests__/holdings.test.ts (8 tests) 8ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Duration  447ms
```

All 8 WACB cases pass:
1. Single BUY with fees — quantity, avgCost, totalCost correct
2. Two BUYs — weighted average computed correctly
3. Partial SELL — quantity reduced, avgCost unchanged
4. Complete SELL — position removed from map
5. SELL without prior BUY — skipped defensively, no crash
6. Oversell — skipped defensively, original BUY preserved
7. Two different tickers — independent holdings, no cross-contamination
8. BUY with zero fees — avgCost equals price exactly

TypeScript compilation: `pnpm tsc --noEmit` exits clean (no errors).

---

## Human Verification Required

### 1. BUY Transaction Flow

**Test:** Navigate to a depot you own. Click "Add Transaction". Enter: Ticker=AAPL, Type=BUY, Date=today, Quantity=10, Price=180.00, Fees=5.00, Currency=USD. Click "Add Transaction".
**Expected:** Dialog closes, page refreshes without full reload, AAPL appears in Holdings table with qty=10, avgCost=180.5000.
**Why human:** Visual rendering and `router.refresh()` re-render behavior cannot be verified programmatically.

### 2. SELL Transaction — avgCost Unchanged

**Test:** After the BUY above, click "Add Transaction" again. Enter: Ticker=AAPL, Type=SELL, Quantity=3, Price=200.00, Fees=2.00, Currency=USD. Submit.
**Expected:** Holdings show qty=7 (not 10), avgCost still 180.5000 (unchanged), transaction history shows 2 rows in date order.
**Why human:** WACB correctness in the live rendered UI requires browser interaction to confirm.

### 3. Form Validation

**Test:** Open Add Transaction dialog. Click "Add Transaction" without filling any fields.
**Expected:** Validation error messages appear inline for required fields (ticker, type, date, quantity, price, currency). No server request is made.
**Why human:** Client-side form validation UX and error message display require interactive browser testing.

### 4. Empty State Rendering

**Test:** Navigate to a depot with no transactions.
**Expected:** Holdings section shows "No holdings yet. Add your first transaction above." and Transaction History shows "No transactions yet." No broken layout, no JS console errors.
**Why human:** Empty-state UI rendering requires browser inspection.

---

## Summary

Phase 3 goal is fully achieved in the codebase. All three plans delivered their artifacts with correct implementation:

- **03-01 (WACB Engine):** `computeHoldings()` is a pure, correct WACB function with 8/8 tests green. No native JS arithmetic on Decimal values — exclusively `.plus()`, `.minus()`, `.times()`, `.dividedBy()`. Defensive against SELL-without-BUY and oversell.

- **03-02 (Transaction API):** `GET` and `POST` handlers are fully wired with Zod validation, Stock FK upsert guard, Decimal serialization via `instanceof Prisma.Decimal` replacer, and correct 401/404 auth responses.

- **03-03 (Depot Page UI):** The depot page Server Component correctly calls `computeHoldings()`, fetches quotes in parallel via `Promise.all`, serializes all Decimal/Date values before the RSC boundary, and renders `HoldingsTable`, `TransactionHistory`, and `AddTransactionDialog`. The dialog POSTs to the API and calls `router.refresh()` on success.

Four human verification items remain — all are visual/interactive behaviors that pass automated checks but require browser confirmation for complete sign-off.

---

_Verified: 2026-02-24T22:22:00Z_
_Verifier: Claude (gsd-verifier)_
