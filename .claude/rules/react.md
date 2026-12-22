---
paths:
  - "src/**/*.tsx"
---

# React, Next.js and UI

`docs/design/reference.html` shows what the app looks like. Tokens and building blocks: `docs/STYLE-GUIDE.md`, values only in `src/app/globals.css`.

## React / Next.js

- Server components are the default. `"use client"` only for state, effects or browser APIs, as far down the tree as possible.
- Never call hooks conditionally. No synchronous `setState` in `useEffect`. Calculate derived values instead of mirroring them in state.
- Every page with data queries has a `loading.tsx` next to it, with the real titles and skeletons from `src/components/page-skeletons.tsx`. It also applies to all pages below; if the list has other skeletons than its subpages, it goes into a route group (`depots/(list)`). What `loading.tsx` imports must not come from a `"use client"` file, except components: constants are only a reference there.
- React Hook Form: `useWatch` instead of `form.watch()`.
- Async confirmation in an AlertDialog through a normal `Button`, not `AlertDialogAction` (Radix closes the dialog before the handler ends).
- Split components over ~250 lines: logic to `src/lib/`, parts into their own components.
- Data access from client components only through `api` from `src/lib/api-client.ts`, no `fetch`. Errors arrive as `ApiError` (message with `errorMessage()`; actions without an error field report through `toastError()`, never swallow them silently), polling through `pollUntil()`. Loading on render through `useLoad()`, no `useEffect` of your own with `api`; what the server already knows is loaded by the page and passed as a prop. A new endpoint gets a function there.

## Displaying numbers

- Use the building blocks from `docs/STYLE-GUIDE.md` → “UI building blocks”: `PageHeader`, `SectionHeader`, `KpiGrid`, `Money`, `Percent`, `FormError`/`FormSuccess`/`FormWarning`, `Tag`, `SegmentedControl`, `Sparkline`, `gainLossClass()`, for charts `chart-theme.tsx`. No copied class lists for these cases.

- Every financial number (amount, percentage, ratio, quantity) gets the class `tabular-nums`. `font-[tabular-nums]` has no effect.
- Format only with `formatCurrency()`, `formatNumber()`, `formatPercent()` from `src/lib/format.ts` and `formatKpi()` and `formatYield()` from `src/lib/format-kpi.ts`.
- Missing values as “N/A”, never as 0 or empty.
- Gain `text-gain`, loss `text-loss`, neutral/unknown `text-muted-foreground`. Green and red only for P&L (always with a sign) and for success/error messages (`FormSuccess`, `FormError`, `destructive`). Transaction types, roles and status tags stay neutral.

## Colors

- Only tokens (`text-brand`, `text-warn`, `bg-secondary`, …), no Tailwind palette colors (`green-500`, `slate-…`) and no `rgb()` values. Exception: the dot colors of the watchlist tags (`src/lib/tag-colors.ts`).
- The accent `brand` only marks active navigation, focus and the main line in a chart. The primary button is `default` (foreground color), not the accent.
- No gradients, no colored shadows. Charts: `var(--chart-1)`, never `hsl(var(--…))` (the tokens are oklch).

## Sizes and spacing

- Text: page and section titles through `PageHeader`/`SectionHeader`, KPI values through `KpiGrid`, tables and body text `text-sm`, labels `text-xs text-muted-foreground`. Weights only `font-normal`, `font-medium`, `font-semibold`; no `font-bold`. Tickers `font-mono`.
- Icons: `h-3 w-3` inline/badges, `h-4 w-4` buttons/navigation, `h-8 w-8` dialogs/empty states.
- Rounding: surfaces `rounded-lg` (6 px), inputs/buttons `rounded-md` (4 px), tags `rounded-sm`. No `rounded-full` except for dots. Cards only for depots; KPIs and tables do not go into cards.
- Mobile first from 375px: `sm:` tablet (e.g. `hidden sm:table-cell`), `md:` desktop (page padding `p-4 md:p-6`), `lg:` wide grids.
- Prefer spacing from `gap-2/3/4`, `space-y-1.5/2/4`, `px-3/4`, `py-2/3`.
