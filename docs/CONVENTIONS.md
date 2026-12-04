# Conventions: Depot Manager

Established patterns and conventions across the codebase. Follow these when adding or modifying code.

## Numbers & Financial Figures

### tabular-nums (MANDATORY)

All financial figures **must** use the `tabular-nums` Tailwind class for digit alignment. This applies to:

- Currency amounts (prices, market values, P&L, cost basis)
- Percentages (returns, yields, margins)
- Ratios (P/E, P/B, D/E, EV/EBITDA)
- Quantities (shares, counts in financial context)

```tsx
// Correct
<TableCell className="text-right tabular-nums">$1,234.56</TableCell>
<p className="text-2xl font-bold tabular-nums">{formatCurrency(value)}</p>

// WRONG — does nothing (arbitrary font-family syntax, not font-variant-numeric)
<p className="font-[tabular-nums]">...</p>
```

**Where applied:**

- Table cells with numeric data
- KPI card values
- Inline financial figures
- Sensitivity table cells

### Number Formatting

- Use `formatCurrency()`, `formatNumber()`, `formatCompact()` from `src/lib/format.ts`
- Use `formatKpi()` from `src/lib/format-kpi.ts` for nullable KPI values (returns "N/A" for null/undefined)
- Never show `0` or blank for missing data — use "N/A"
- Prisma `Decimal` values serialized as strings across RSC boundary — wrap with `Number()` before calling `.toFixed()`

### Gain/Loss Colors

| State             | Class                                  |
| ----------------- | -------------------------------------- |
| Positive / gain   | `text-green-500` or `text-emerald-500` |
| Negative / loss   | `text-red-500`                         |
| Neutral / unknown | `text-muted-foreground`                |

## Typography

### Font Stack

- Sans: `--font-geist-sans` (variable)
- Mono: `--font-geist-mono` (variable)

### Text Sizes

| Context           | Size       | Weight          | Extra                     |
| ----------------- | ---------- | --------------- | ------------------------- |
| KPI card values   | `text-2xl` | `font-bold`     | `tabular-nums`            |
| Section headings  | `text-lg`  | `font-semibold` | —                         |
| Table headers     | `text-sm`  | `font-medium`   | —                         |
| Table data        | `text-sm`  | normal          | `tabular-nums` on numbers |
| Labels / captions | `text-xs`  | `font-medium`   | `text-muted-foreground`   |
| Body text         | `text-sm`  | normal          | —                         |

## Components

### Card Structure

```tsx
<Card>
  {" "}
  {/* rounded-xl border shadow-sm py-6 */}
  <CardHeader>
    {" "}
    {/* px-6 gap-2 */}
    <CardTitle>Title</CardTitle> {/* font-semibold leading-none */}
  </CardHeader>
  <CardContent>
    {" "}
    {/* px-6 */}
    {/* content */}
  </CardContent>
</Card>
```

### Icon Sizing

| Context                       | Size      |
| ----------------------------- | --------- |
| Small (badges, inline)        | `h-3 w-3` |
| Standard (buttons, nav)       | `h-4 w-4` |
| Large (dialogs, empty states) | `h-8 w-8` |

### Rounding

| Element                     | Class                       |
| --------------------------- | --------------------------- |
| Cards                       | `rounded-xl` (Card default) |
| Containers, inputs, buttons | `rounded-md`                |
| Badges, pills, avatars      | `rounded-full`              |
| Smaller elements            | `rounded-sm`                |

## Layout

### Responsive Breakpoints

- Mobile-first: base styles for 375px+
- `sm:` — tablet adjustments (e.g., show hidden columns: `hidden sm:table-cell`)
- `md:` — desktop layout (e.g., page padding: `p-4 md:p-6`)
- `lg:` — wide desktop (e.g., multi-column grids)

### Common Grid Patterns

```tsx
// KPI cards — 2-col mobile, flex desktop
<div className="grid grid-cols-2 gap-3 md:flex md:gap-3">

// Holdings metrics — responsive 2→4 cols
<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">

// Fundamentals — responsive 2→3→5 cols
<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
```

### Spacing Scale

Most common values:

- Gaps: `gap-2`, `gap-3`, `gap-4`
- Padding: `px-3`/`px-4`, `py-2`/`py-3`
- Vertical stacks: `space-y-4`, `space-y-2`, `space-y-1.5`

## Color System

- OKLch color space with full light/dark mode
- CSS custom properties defined in `src/app/globals.css`
- shadcn/ui semantic tokens: `background`, `foreground`, `primary`, `secondary`, `muted`, `accent`, `destructive`
- Charts: `chart-1` through `chart-5`
- Dark mode is default

## Data Patterns

### Prisma Decimal Serialization

Prisma `Decimal` values cannot cross the RSC boundary. Always convert in server components:

```tsx
// Server component — convert before passing to client
const value = row.close.toNumber();
```

In client-side API responses, Decimal values arrive as strings. Always wrap with `Number()`:

```tsx
// Client component — API response has string values
Number(data.peRatio).toFixed(2);
```

### SWR-Style Caching

- `getCachedQuoteSWR()` — never blocks renders; returns stale data + triggers background refresh
- Skeleton loading states during refresh
- Pattern: stale → skeleton → fresh data

### Null Handling for KPIs

```tsx
formatKpi(value); // Returns "N/A" for null/undefined, formatted string otherwise
```

---

_Last updated: 2026-03-11_
