# Style Guide: Depot Manager

Visual design system reference. Documents colors, dark mode architecture, radius system, font setup, page layout patterns, and installed component inventory.

**Companion document:** See `CONVENTIONS.md` for code patterns, number formatting, gain/loss colors, typography scale, card structure, icon sizing, rounding, spacing, and data patterns. This guide covers what CONVENTIONS.md explicitly excludes: the raw design system tokens and layout shell implementation.

---

## Color Palette

The app uses the **OKLch color space** — a perceptually uniform, human-readable alternative to HSL. The format is `oklch(lightness chroma hue)` where lightness ranges 0–1, chroma is the colorfulness (0 = grey), and hue is degrees on the color wheel.

All colors are defined as CSS custom properties in `src/app/globals.css` and mapped to Tailwind utilities via `@theme inline`.

### Semantic Tokens — Light Mode

Defined on `:root`:

```css
--radius: 0.625rem;

/* Surfaces */
--background: oklch(1 0 0); /* pure white */
--card: oklch(1 0 0); /* pure white */
--popover: oklch(1 0 0); /* pure white */

/* Foregrounds */
--foreground: oklch(0.129 0.042 264.695); /* near-black blue-slate */
--card-foreground: oklch(0.129 0.042 264.695); /* same */
--popover-foreground: oklch(0.129 0.042 264.695); /* same */

/* Primary — dark blue-slate (used for active states, CTA buttons) */
--primary: oklch(0.208 0.042 265.755); /* very dark blue-slate */
--primary-foreground: oklch(0.984 0.003 247.858); /* near-white */

/* Secondary — pale blue-grey (used for subtle backgrounds) */
--secondary: oklch(0.968 0.007 247.896); /* very light cool grey */
--secondary-foreground: oklch(0.208 0.042 265.755);

/* Muted — same as secondary (used for placeholder text, disabled states) */
--muted: oklch(0.968 0.007 247.896);
--muted-foreground: oklch(0.554 0.046 257.417); /* mid grey-blue */

/* Accent — same as secondary (used for hover highlights) */
--accent: oklch(0.968 0.007 247.896);
--accent-foreground: oklch(0.208 0.042 265.755);

/* Destructive — red-orange */
--destructive: oklch(0.577 0.245 27.325); /* medium red */

/* Borders & inputs */
--border: oklch(0.929 0.013 255.508); /* light blue-grey */
--input: oklch(0.929 0.013 255.508); /* same */
--ring: oklch(0.704 0.04 256.788); /* medium blue-grey focus ring */
```

### Semantic Tokens — Dark Mode

Defined on `.dark`:

```css
/* Surfaces — inverted: dark backgrounds, elevated cards */
--background: oklch(0.129 0.042 264.695); /* near-black blue-slate */
--card: oklch(0.208 0.042 265.755); /* slightly lighter dark blue-slate */
--popover: oklch(0.208 0.042 265.755); /* same as card */

/* Foregrounds — near-white */
--foreground: oklch(0.984 0.003 247.858);
--card-foreground: oklch(0.984 0.003 247.858);
--popover-foreground: oklch(0.984 0.003 247.858);

/* Primary — light blue-grey (inverted from light mode) */
--primary: oklch(0.929 0.013 255.508); /* light blue-grey */
--primary-foreground: oklch(0.208 0.042 265.755); /* dark blue-slate */

/* Secondary — dark blue-grey (slightly lighter than background) */
--secondary: oklch(0.279 0.041 260.031);
--secondary-foreground: oklch(0.984 0.003 247.858);

/* Muted — same as secondary */
--muted: oklch(0.279 0.041 260.031);
--muted-foreground: oklch(0.704 0.04 256.788); /* medium blue-grey */

/* Accent — same as secondary */
--accent: oklch(0.279 0.041 260.031);
--accent-foreground: oklch(0.984 0.003 247.858);

/* Destructive — lighter red for dark background readability */
--destructive: oklch(0.704 0.191 22.216);

/* Borders — white at low opacity (renders as subtle dark outline) */
--border: oklch(1 0 0 / 10%);
--input: oklch(1 0 0 / 15%); /* slightly brighter for inputs */
--ring: oklch(0.551 0.027 264.364);
```

Note that in dark mode, borders use `oklch(1 0 0 / 10%)` — translucent white — rather than an absolute dark colour. This means they adapt correctly when layered over different surface elevations.

### Chart Colors

Five chart tokens, both modes. Light and dark palettes are deliberately different to ensure vibrance on each background:

**Light mode:**

```css
--chart-1: oklch(0.646 0.222 41.116); /* warm orange */
--chart-2: oklch(0.6 0.118 184.704); /* teal/cyan */
--chart-3: oklch(0.398 0.07 227.392); /* muted blue */
--chart-4: oklch(0.828 0.189 84.429); /* yellow-green */
--chart-5: oklch(0.769 0.188 70.08); /* golden yellow */
```

**Dark mode:**

```css
--chart-1: oklch(0.488 0.243 264.376); /* vivid blue-purple */
--chart-2: oklch(0.696 0.17 162.48); /* bright green */
--chart-3: oklch(0.769 0.188 70.08); /* golden yellow */
--chart-4: oklch(0.627 0.265 303.9); /* vivid violet */
--chart-5: oklch(0.645 0.246 16.439); /* vivid red-orange */
```

Use these tokens via `var(--chart-1)` through `var(--chart-5)` in Recharts configs, or via Tailwind as `bg-chart-1`, `text-chart-1`, etc.

### Sidebar Tokens

The sidebar has its own token set, allowing it to diverge from the main surface in future:

**Light mode:**

```css
--sidebar: oklch(0.984 0.003 247.858); /* near-white, distinct from pure white background */
--sidebar-foreground: oklch(0.129 0.042 264.695);
--sidebar-primary: oklch(0.208 0.042 265.755);
--sidebar-primary-foreground: oklch(0.984 0.003 247.858);
--sidebar-accent: oklch(0.968 0.007 247.896);
--sidebar-accent-foreground: oklch(0.208 0.042 265.755);
--sidebar-border: oklch(0.929 0.013 255.508);
--sidebar-ring: oklch(0.704 0.04 256.788);
```

**Dark mode:**

```css
--sidebar: oklch(0.208 0.042 265.755); /* card-level elevation, not background */
--sidebar-foreground: oklch(0.984 0.003 247.858);
--sidebar-primary: oklch(0.488 0.243 264.376); /* vivid blue — matches chart-1 dark */
--sidebar-primary-foreground: oklch(0.984 0.003 247.858);
--sidebar-accent: oklch(0.279 0.041 260.031);
--sidebar-accent-foreground: oklch(0.984 0.003 247.858);
--sidebar-border: oklch(1 0 0 / 10%);
--sidebar-ring: oklch(0.551 0.027 264.364);
```

In practice, the app uses custom Tailwind classes (`bg-background`, `border-border`) for the sidebar rather than the sidebar-specific tokens. The sidebar token set is available for future customisation.

---

## Dark Mode Architecture

### Why Dark-Only

The app is **dark mode only**. The ThemeProvider is configured to force dark mode unconditionally:

```tsx
// src/app/layout.tsx
<ThemeProvider
  attribute="class"
  defaultTheme="dark"
  enableSystem={false}
  disableTransitionOnChange
>
```

- `attribute="class"` — applies the `.dark` class to `<html>` (next-themes convention)
- `defaultTheme="dark"` — forces dark mode as the starting state
- `enableSystem={false}` — prevents overriding with the OS theme preference
- `disableTransitionOnChange` — prevents flash of unstyled content on load

The `.dark` class is therefore always present on `<html>`. All CSS variables in the `.dark` block are the operative values.

### suppressHydrationWarning

The `<html>` tag carries `suppressHydrationWarning`:

```tsx
<html lang="en" suppressHydrationWarning>
```

next-themes applies the `.dark` class on the client before React hydrates, causing a mismatch between server-rendered HTML (no class) and client HTML (has `.dark`). `suppressHydrationWarning` tells React to ignore this specific attribute difference during hydration. Without it, React would log a hydration error.

### CSS Custom Variant

Dark mode styles in Tailwind are scoped via a custom variant defined in `globals.css`:

```css
@custom-variant dark (&:is(.dark *));
```

This means any `dark:` prefix in Tailwind class names targets elements inside `.dark` ancestors — the expected shadcn/ui behaviour.

---

## Radius System

The base radius is `0.625rem` (10px at default browser font size). All radius tokens are computed from this base:

```css
/* Defined in @theme inline */
--radius-sm:  calc(var(--radius) - 4px);  /* 0.375rem / 6px */
--radius-md:  calc(var(--radius) - 2px);  /* 0.5rem / 8px */
--radius-lg:  var(--radius);              /* 0.625rem / 10px */  ← base
--radius-xl:  calc(var(--radius) + 4px);  /* 0.875rem / 14px */
--radius-2xl: calc(var(--radius) + 8px);  /* 1.125rem / 18px */
--radius-3xl: calc(var(--radius) + 12px); /* 1.375rem / 22px */
--radius-4xl: calc(var(--radius) + 16px); /* 1.625rem / 26px */
```

In Tailwind, these map to `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-3xl`, `rounded-4xl`. The base is `rounded-lg`.

For which class applies to which element type (cards, buttons, badges), see the Rounding table in `CONVENTIONS.md`.

---

## Font Setup

### Declared vs. Applied

There is a discrepancy between the font declared in `layout.tsx` and the font actually applied:

```tsx
// src/app/layout.tsx — declares Inter
import { Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"] });

// Applied as className on <body>
<body className={inter.className}>
```

However, `globals.css` overrides the font via CSS variables:

```css
@theme inline {
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}
```

And `CONVENTIONS.md` lists the actual font stack as Geist Sans / Geist Mono.

**Result:** Inter is loaded and applied to `<body>` via `inter.className`, but Tailwind's `font-sans` utility resolves to `--font-geist-sans`. Components using `font-sans` (directly or via shadcn/ui defaults) will use Geist. Any unstyled text that inherits from `<body>` directly uses Inter.

**Practical effect:** The visual difference is minor since both are clean sans-serif fonts. However, any future font change should update both `layout.tsx` (the `next/font` import) and the `@theme inline` CSS variable in `globals.css`.

---

## Page Layout Patterns

### Standard Page Wrapper

Every page inside the app shell uses the same outer wrapper:

```tsx
<div className="p-4 md:p-6 space-y-4 md:space-y-6">
```

- `p-4 md:p-6` — 16px mobile padding, 24px desktop
- `space-y-4 md:space-y-6` — 16px vertical gap between sections on mobile, 24px on desktop

### Page Title Block

```tsx
<div>
  <h1 className="text-2xl font-bold text-foreground">Page Title</h1>
  <p className="mt-1 text-sm text-muted-foreground">Subtitle or context line</p>
</div>
```

### Section Header

```tsx
<h2 className="mb-3 text-sm font-medium tracking-wide text-muted-foreground uppercase">
  Section Name
</h2>
```

Used for named sections within a page (e.g., "Portfolio Summary", "My Depots"). Small, uppercase, muted — subordinate to the page title.

### App Shell Layout

The outer shell is a two-column layout: sidebar (desktop) + scrollable main content. Defined in `src/components/app-shell.tsx`.

```tsx
<div className="flex h-[100dvh] bg-background">
  {/* Desktop sidebar — 224px fixed width, hidden on mobile */}
  <aside className="hidden w-56 flex-col border-r border-border md:flex">
    {/* 56px tall header with app name */}
    <div className="flex h-14 items-center border-b border-border px-4">...</div>
    {/* Scrollable nav area */}
    <nav className="flex-1 space-y-1 p-2">...</nav>
    {/* Fixed footer: password, admin link, sign out */}
    <div className="border-t border-border p-2">...</div>
  </aside>

  {/* Main content — fills remaining space, scrolls independently */}
  <main className="flex-1 overflow-auto">
    {/* Mobile top bar — sticky, blurred, 56px */}
    <div className="sticky top-0 z-10 flex h-14 items-center border-b border-border bg-background/80 px-4 backdrop-blur-md md:hidden">
      ...
    </div>
    {children}
  </main>
</div>
```

Key measurements:

- `h-[100dvh]` — full dynamic viewport height (handles mobile browser chrome)
- Sidebar: `w-56` = 224px
- Header / top bar: `h-14` = 56px
- Mobile top bar: `bg-background/80 backdrop-blur-md` — semi-transparent with blur

### Active Nav Link

Active state is determined by `pathname.startsWith(href)` (prefix match, not exact match). This means `/depots/abc123` keeps the Depots nav item active.

```tsx
className={cn(
  "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
  pathname.startsWith(href)
    ? "border-l-2 border-primary text-foreground bg-accent/30 pl-[10px]"
    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
)}
```

Active link styles:

- `border-l-2 border-primary` — 2px left border in primary colour (the visual indicator)
- `bg-accent/30` — subtle tinted background
- `pl-[10px]` — compensates for the 2px border so text doesn't shift (normal `px-3` = 12px, minus 2px border = 10px)
- `text-foreground` — full contrast text

Inactive link styles:

- `text-muted-foreground` — reduced contrast
- `hover:text-foreground hover:bg-accent/50` — hover brightens text and adds background

### Mobile Navigation

On mobile, the sidebar is replaced by a Sheet (slide-in drawer from the left) triggered by a hamburger button in the top bar. The Sheet uses `w-64` (256px) and mirrors the desktop nav item structure with larger touch targets (`min-h-[44px]`, `py-3`).

```tsx
<Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
  <SheetContent side="left" className="w-64 p-0">
    ...
  </SheetContent>
</Sheet>
```

---

## shadcn/ui Component Inventory

Installed components in `src/components/ui/`:

| Component     | File                | Primary usage                           |
| ------------- | ------------------- | --------------------------------------- |
| Alert Dialog  | `alert-dialog.tsx`  | Destructive confirmation dialogs        |
| Avatar        | `avatar.tsx`        | User avatars (admin page)               |
| Badge         | `badge.tsx`         | Status labels, currency tags            |
| Button        | `button.tsx`        | All interactive buttons                 |
| Card          | `card.tsx`          | Data containers, KPI cards              |
| Chart         | `chart.tsx`         | Recharts wrapper with theme integration |
| Dialog        | `dialog.tsx`        | Modal dialogs (password change, etc.)   |
| Dropdown Menu | `dropdown-menu.tsx` | Context menus, action menus             |
| Form          | `form.tsx`          | React Hook Form integration             |
| Input         | `input.tsx`         | Text inputs                             |
| Label         | `label.tsx`         | Form labels                             |
| Select        | `select.tsx`        | Dropdown selects                        |
| Separator     | `separator.tsx`     | Horizontal dividers                     |
| Sheet         | `sheet.tsx`         | Slide-in panels (mobile nav)            |
| Skeleton      | `skeleton.tsx`      | Loading placeholders                    |
| Switch        | `switch.tsx`        | Toggle inputs                           |
| Table         | `table.tsx`         | Data tables                             |
| Textarea      | `textarea.tsx`      | Multi-line text inputs                  |

**Chart component note:** `chart.tsx` is a custom shadcn/ui chart wrapper that injects CSS chart token variables into a `ChartContainer`. All Recharts charts in the app go through this component to receive the correct `chart-1`…`chart-5` token colours.

---

## Component & Layout Rules

Moved here from CONVENTIONS.md (2026-12-04). This file covers everything visual; `docs/CONVENTIONS.md` covers code. These rules will be replaced by shared UI building blocks in #19.

### Numbers & Financial Figures

#### tabular-nums (MANDATORY)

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

#### Number Formatting

- Use `formatCurrency()`, `formatNumber()`, `formatCompact()` from `src/lib/format.ts`
- Use `formatKpi()` from `src/lib/format-kpi.ts` for nullable KPI values (returns "N/A" for null/undefined)
- Never show `0` or blank for missing data — use "N/A"
- Prisma `Decimal` values serialized as strings across RSC boundary — wrap with `Number()` before calling `.toFixed()`

#### Gain/Loss Colors

| State             | Class                                  |
| ----------------- | -------------------------------------- |
| Positive / gain   | `text-green-500` or `text-emerald-500` |
| Negative / loss   | `text-red-500`                         |
| Neutral / unknown | `text-muted-foreground`                |

### Typography

#### Font Stack

- Sans: `--font-geist-sans` (variable)
- Mono: `--font-geist-mono` (variable)

#### Text Sizes

| Context           | Size       | Weight          | Extra                     |
| ----------------- | ---------- | --------------- | ------------------------- |
| KPI card values   | `text-2xl` | `font-bold`     | `tabular-nums`            |
| Section headings  | `text-lg`  | `font-semibold` | —                         |
| Table headers     | `text-sm`  | `font-medium`   | —                         |
| Table data        | `text-sm`  | normal          | `tabular-nums` on numbers |
| Labels / captions | `text-xs`  | `font-medium`   | `text-muted-foreground`   |
| Body text         | `text-sm`  | normal          | —                         |

### Components

#### Card Structure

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

#### Icon Sizing

| Context                       | Size      |
| ----------------------------- | --------- |
| Small (badges, inline)        | `h-3 w-3` |
| Standard (buttons, nav)       | `h-4 w-4` |
| Large (dialogs, empty states) | `h-8 w-8` |

#### Rounding

| Element                     | Class                       |
| --------------------------- | --------------------------- |
| Cards                       | `rounded-xl` (Card default) |
| Containers, inputs, buttons | `rounded-md`                |
| Badges, pills, avatars      | `rounded-full`              |
| Smaller elements            | `rounded-sm`                |

### Layout

#### Responsive Breakpoints

- Mobile-first: base styles for 375px+
- `sm:` — tablet adjustments (e.g., show hidden columns: `hidden sm:table-cell`)
- `md:` — desktop layout (e.g., page padding: `p-4 md:p-6`)
- `lg:` — wide desktop (e.g., multi-column grids)

#### Common Grid Patterns

```tsx
// KPI cards — 2-col mobile, flex desktop
<div className="grid grid-cols-2 gap-3 md:flex md:gap-3">

// Holdings metrics — responsive 2→4 cols
<div className="grid grid-cols-2 sm:grid-cols-4 gap-4">

// Fundamentals — responsive 2→3→5 cols
<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
```

#### Spacing Scale

Most common values:

- Gaps: `gap-2`, `gap-3`, `gap-4`
- Padding: `px-3`/`px-4`, `py-2`/`py-3`
- Vertical stacks: `space-y-4`, `space-y-2`, `space-y-1.5`

### Color System

- OKLch color space with full light/dark mode
- CSS custom properties defined in `src/app/globals.css`
- shadcn/ui semantic tokens: `background`, `foreground`, `primary`, `secondary`, `muted`, `accent`, `destructive`
- Charts: `chart-1` through `chart-5`
- Dark mode is default

---

## Relationship to CONVENTIONS.md

STYLE-GUIDE.md = visual design (tokens, layout, component styling). CONVENTIONS.md = code (structure, data flow, error handling, tooling). New visual rules go here, new code rules go there.
