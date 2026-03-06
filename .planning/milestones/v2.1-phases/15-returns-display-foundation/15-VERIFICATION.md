---
phase: 15-returns-display-foundation
verified: "2026-03-01T20:42:00Z"
status: passed
score: 8/8 requirements verified
re_verification:
  previous_status: gaps_found
  previous_score: 7/8
  gaps_closed:
    - "Depot KPI cards Gain/Loss and Total Return now include dividend income (RETN-02 fully wired)"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Navigate to a depot with dividend transactions. Check KPI cards — Gain/Loss and Total Return should reflect capital gains plus dividends received."
    expected: "KPI card Gain/Loss = (current market value - invested capital + dividends received). Total Return % includes dividend income."
    why_human: "Requires a depot with real DIVIDEND transactions to visually confirm values are correct."
  - test: "Open bulk entry dialog on desktop. Verify grid columns are readable and the dialog is wider than default."
    expected: "Dialog renders at ~1024px wide (sm:max-w-5xl), 9-column grid is legible."
    why_human: "Responsive layout behavior requires visual inspection."
  - test: "View depot list page on mobile (< 640px viewport). Confirm bulk entry and CSV import buttons are absent."
    expected: "No 'Bulk Entry' or 'Import CSV' buttons visible on mobile viewport."
    why_human: "Mobile/responsive behavior requires viewport resizing."
  - test: "View a public depot card that is not owned by you. Confirm blue left border accent is visible."
    expected: "Non-owned public depot cards have a blue-500/50 left border accent."
    why_human: "Visual distinction requires seeing shared/public depot cards in a real browser."
---

# Phase 15: Returns & Display Foundation — Verification Report

**Phase Goal:** Establish shared formatting utilities, add total return calculations including dividends, and polish UI issues (bulk dialog sizing, depot visual distinction, responsive buttons, dead code cleanup).
**Verified:** 2026-03-01T20:42:00Z
**Status:** passed
**Re-verification:** Yes — after gap closure (plan 15-06 wired totalDividends prop)

---

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | formatNumber/formatCurrency/formatPercent exist and work (PLSH-01) | VERIFIED | src/lib/format.ts exports all three functions; 29 tests pass |
| 2 | Holdings table shows "Total P&L" and "Total Return" columns including dividends (RETN-01, RETN-02) | VERIFIED | holdings-table.tsx headers correct; depot page computes dividendsReceived per ticker |
| 3 | Depot KPI cards Gain/Loss and Total Return include dividend income (RETN-02) | VERIFIED | depot-performance-section.tsx line 235: totalDividends={visibleData.length > 0 ? visibleData[visibleData.length - 1].dividendAccumulated : 0} — gap closed by plan 15-06 |
| 4 | All financial components import from shared format.ts (PLSH-01) | VERIFIED | holdings-table, depot-kpi-cards, depot-card, portfolio-kpi-cards, depot-performance-chart all import from @/lib/format |
| 5 | Bulk entry inputs show thousand separators on blur (PLSH-02) | VERIFIED | bulk-transaction-form.tsx has formatInputDisplay/stripFormatting helpers with onBlur/onFocus handlers |
| 6 | Bulk entry buttons hidden on mobile; dialog wider on desktop (PLSH-03) | VERIFIED | depot-page-client.tsx:77 uses `hidden sm:flex`; bulk-transaction-form.tsx:176 uses `sm:max-w-5xl` |
| 7 | Shared/public non-owned depot cards have visual distinction (PLSH-04) | VERIFIED | depot-card.tsx lines 44-45: border-l-4 border-l-blue-500/50 for public, border-l-amber-500/50 for shared non-owned |
| 8 | watchlist-actions.tsx deleted (HSKP-01) | VERIFIED | File does not exist |
| 9 | README includes database migration step (HSKP-02) | VERIFIED | README.md line 28: `npx prisma migrate deploy` |
| 10 | Performance chart shows total return line including dividends (RETN-01) | VERIFIED | performance.ts accumulates dividendAccumulated; chart renders dashed totalReturn line |
| 11 | 96/96 tests pass | VERIFIED | 7 test files, 96 tests, 0 failures |

**Score:** 8/8 requirements verified

---

## Required Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `src/lib/format.ts` | VERIFIED | Exports formatNumber, formatCurrency, formatPercent; en-US locale, compact notation at 10k+ |
| `src/lib/__tests__/format.test.ts` | VERIFIED | 29 tests covering all format behaviors |
| `src/lib/format-kpi.ts` | VERIFIED | Delegates to formatNumber from format.ts |
| `src/components/holdings-table.tsx` | VERIFIED | HoldingRow has dividendsReceived and totalReturnPct; columns labeled "Total P&L" and "Total Return" |
| `src/components/depot-kpi-cards.tsx` | VERIFIED | Accepts and uses totalDividends prop in gainLoss, totalReturn%, and CAGR calculations |
| `src/components/depot-performance-section.tsx` | VERIFIED | Line 235: passes totalDividends={visibleData[last].dividendAccumulated} to DepotKpiCards — gap closed |
| `src/components/depot-page-client.tsx` | VERIFIED | `hidden sm:flex` wraps bulk buttons at line 77 |
| `src/components/bulk-transaction-form.tsx` | VERIFIED | formatInputDisplay/stripFormatting; onBlur/onFocus on numeric inputs; sm:max-w-5xl on dialog |
| `src/components/depot-card.tsx` | VERIFIED | border-l-4 blue-500/50 for public non-owned, amber-500/50 for shared non-owned |
| `src/lib/performance.ts` | VERIFIED | ChartPoint includes dividendAccumulated and totalReturn; DIVIDEND transactions accumulated in replay loop |
| `src/components/depot-performance-chart.tsx` | VERIFIED | Renders dashed totalReturn line when hasDividends; tooltip shows dividends and total return |
| `README.md` | VERIFIED | Database Setup section with prisma migrate deploy |
| `src/components/watchlist-actions.tsx` | VERIFIED (DELETED) | File deleted; no import references |

---

## Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/lib/format.ts` | all components | import { formatNumber, formatCurrency, formatPercent } | VERIFIED | holdings-table, depot-kpi-cards, depot-card, depot-performance-chart all import correctly |
| `src/lib/format-kpi.ts` | `src/lib/format.ts` | import { formatNumber } | VERIFIED | format-kpi.ts delegates to shared format |
| `depots/[id]/page.tsx` | `DIVIDEND` transactions | dividendsByTicker accumulation | VERIFIED | Aggregates dividends per ticker; fed into holdingsDisplay totalPnl |
| `src/lib/performance.ts` | `depot-performance-chart.tsx` | ChartPoint.dividendAccumulated + totalReturn | VERIFIED | ChartPoint interface has both fields; chart uses them |
| `depot-performance-section.tsx` | `depot-kpi-cards.tsx` | totalDividends prop from ChartPoint.dividendAccumulated | WIRED | Line 235: totalDividends={visibleData.length > 0 ? visibleData[visibleData.length - 1].dividendAccumulated : 0} — fixed by plan 15-06 |
| `bulk-transaction-form.tsx` | `ui/dialog.tsx` | sm:max-w-5xl className override | VERIFIED | sm:max-w-5xl at line 176; tailwind-merge resolves correctly |
| `depot-page-client.tsx` | bulk buttons | hidden sm:flex | VERIFIED | Line 77 confirmed |

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| RETN-01 | 15-02, 15-05 | Holdings P&L includes dividend income | VERIFIED | depot page computes dividendsReceived; performance.ts accumulates dividends in chart timeline |
| RETN-02 | 15-02, 15-05, 15-06 | Holdings table and KPI cards display total return % including dividends | VERIFIED | Holdings table columns correct; KPI cards now receive totalDividends from ChartPoint.dividendAccumulated (plan 15-06) |
| PLSH-01 | 15-01, 15-02 | Compact number notation (k/M) for all financial numbers | VERIFIED | format.ts with compact logic; all key components use it; 29 tests pass |
| PLSH-02 | 15-03 | Thousand separators in number input fields | VERIFIED | formatInputDisplay/stripFormatting implemented; onBlur/onFocus on all numeric inputs in bulk form |
| PLSH-03 | 15-03, 15-04 | Bulk dialog wider on desktop; bulk buttons hidden on mobile | VERIFIED | sm:max-w-5xl on dialog; hidden sm:flex on button group |
| PLSH-04 | 15-03 | Shared/public depots visually distinguished | VERIFIED | border-l-4 blue/amber accent on DepotCard for non-owned depots |
| HSKP-01 | 15-03 | Dead code (watchlist-actions.tsx) deleted | VERIFIED | File does not exist |
| HSKP-02 | 15-03 | Database migration step in README | VERIFIED | README.md has Database Setup section with prisma migrate deploy |

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/components/dcf-calculator.tsx` | 63 | Local `formatCurrencyLocal` alongside shared import | Warning | DCF-only inconsistency; not a phase requirement; does use shared formatter internally |

No blocker anti-patterns found. The single warning from the previous verification (depot-performance-section.tsx missing totalDividends) is now resolved.

---

## Human Verification Required

### 1. KPI Cards Dividend Inclusion

**Test:** On a depot with DIVIDEND transactions, compare KPI card "Gain/Loss" value to sum of (market value - invested capital + total dividends received).
**Expected:** KPI card value matches the dividend-inclusive calculation.
**Why human:** Requires live data with actual dividend transactions to confirm numeric correctness end-to-end.

### 2. Bulk Dialog Width on Desktop

**Test:** Open bulk transaction dialog on a desktop screen (> 1024px wide). Verify the 9-column grid is readable.
**Expected:** Dialog renders at ~1024px, all columns visible without horizontal scroll.
**Why human:** Responsive layout behavior; requires visual inspection.

### 3. Mobile Button Hiding

**Test:** On mobile (< 640px viewport), navigate to a depot page. Confirm no "Bulk Entry" or "Import CSV" buttons are visible.
**Expected:** Both buttons hidden; transaction history section header shows no buttons.
**Why human:** Requires viewport resize or mobile device.

### 4. Depot Card Visual Distinction

**Test:** View the depot list while logged in as a user who has access to a public or shared depot they do not own.
**Expected:** Non-owned public depot cards have a blue left border accent; non-owned shared depot cards have an amber left border accent.
**Why human:** Requires multi-user scenario or specific depot sharing setup.

---

## Re-Verification Summary

**Gap closed:** The single blocker from the previous verification (RETN-02 partial) is fully resolved.

Plan 15-06 made a one-line change to `depot-performance-section.tsx` line 235:

```tsx
// Before (broken — totalDividends defaulted to 0):
<DepotKpiCards data={visibleData} currency={depotCurrency} />

// After (fixed — dividendAccumulated from last visible ChartPoint):
<DepotKpiCards
  data={visibleData}
  currency={depotCurrency}
  totalDividends={visibleData.length > 0 ? visibleData[visibleData.length - 1].dividendAccumulated : 0}
/>
```

`DepotKpiCards` already handled the prop correctly internally — only the prop wire was missing. No regressions found: TypeScript compiles cleanly, all 96 tests pass, and all 7 other previously-verified items are unchanged.

---

_Verified: 2026-03-01T20:42:00Z_
_Verifier: Claude (gsd-verifier)_
