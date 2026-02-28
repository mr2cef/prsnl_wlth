# UI Design Research: Premium Fintech Layout Patterns

**Project:** Depot Manager v2.0
**Researched:** 2026-02-27
**Focus:** Escaping the "shadcn template" look while keeping the stack (Next.js, shadcn/ui, Tailwind, dark mode, Recharts)
**Overall confidence:** HIGH (verified across multiple authoritative sources + codebase audit)

---

## 1. What Makes the Current UI Look Generic

This is the diagnosis before the prescription. After auditing the actual codebase, these are the specific problems:

### The "AI-generated shadcn template" tell-signs present in the current code

**Uniform spacing and padding everywhere.**
Every Card uses the same default padding. The `DepotKpiCards` component uses `py-3` / `px-4` / `py-0` — all from the same default scale. Premium apps vary their rhythm deliberately: tighter data rows, more generous section headers, breathing room around key numbers.

**No typographic hierarchy beyond size.**
The KPI cards show a label in `text-xs text-muted-foreground` and a value in `text-sm font-bold`. The difference is 4px in size. Premium financial UIs make the primary number large (e.g., `text-2xl` or `text-3xl`) so it reads at a glance. A good KPI card should scream the number and whisper the label, not whisper both.

**Numbers use proportional spacing, not tabular spacing.**
The holdings table right-aligns numbers (`text-right`) but does not apply `tabular-nums`. This means digits shift width as values change (e.g., "1" is narrower than "8"), creating a wobbly, un-aligned appearance in columns. This is the single most common detail that separates financial UI from generic UI.

**Table rows are the same visual weight as everything else.**
No distinction between primary columns (ticker, P&L) and secondary KPI columns (P/E, P/B). Identical text weight, identical color. Premium tables visually group columns — the important data is foreground, the secondary data is muted but consistent.

**The sidebar is standard shadcn sidebar: icon + label, grey on grey.**
Width is 56 (14rem), nav links use `bg-accent` for active state. This is the default. The active-state highlight is a full block accent — identical to every Next.js + shadcn starter template.

**Card borders are the same opacity everywhere.**
`--border: oklch(1 0 0 / 10%)` — barely visible. Cards therefore float without enough definition in dark mode, creating a flat, formless appearance where the eye doesn't know what's a card, what's a section, what's interactive.

**No visual anchors or accent elements.**
Nothing guides the eye to the most important element on the page. No strong typographic anchor, no bold color accent used sparingly, no spatial rhythm to indicate importance hierarchy.

**Page layout is a single column of stacked cards.**
Holdings page: card with transaction button, card with holdings table, card with transaction history. All the same width, all the same visual weight. This is the pattern AI generates because it is safe — but it is not distinctive.

---

## 2. Premium Fintech Layout Patterns

### Pattern 1: Dashboard Grid with Intentional Asymmetry (Bento-style)

**What it is:** Instead of uniform cards in a single column, use a CSS grid where different cards take different proportions based on their informational importance.

**Why it works:** Asymmetry signals that someone made a deliberate decision about what matters most. The eye immediately understands hierarchy.

**Concrete application for Depot Manager dashboard:**
```
Mobile (375px): single column, all cards full-width, stacked
Desktop (md+): CSS grid 12 columns
  - Portfolio value hero: col-span-8, 2 rows tall
  - Total P&L card: col-span-4, 1 row
  - CAGR card: col-span-4, 1 row
  - Allocation chart: col-span-5, full height
  - Top movers list: col-span-7, full height
```

**Tailwind implementation:**
```tsx
<div className="grid grid-cols-1 md:grid-cols-12 gap-4">
  <div className="md:col-span-8 md:row-span-2"> {/* hero value card */}
  <div className="md:col-span-4"> {/* P&L */}
  <div className="md:col-span-4"> {/* CAGR */}
  <div className="md:col-span-5"> {/* allocation */}
  <div className="md:col-span-7"> {/* holdings summary */}
</div>
```

Keep gap consistent at `gap-3` (12px) or `gap-4` (16px) — not both.

### Pattern 2: The Hero Number

**What it is:** One number on a page should be visually dominant — 3-5x larger than surrounding text. This is the "answer" the page is giving.

**Why it works:** Financial apps are about answering "how much?" The answer should be instantly visible from arm's length.

**Concrete application:**
- Portfolio dashboard: total portfolio value in `text-4xl font-bold tracking-tight` — the dominant element on the page
- Depot page: current market value of that depot, same treatment
- DCF page: intrinsic value estimate vs. current price — large and color-coded

**Tailwind pattern:**
```tsx
{/* Hero metric */}
<div>
  <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
    Portfolio Value
  </p>
  <p className="text-4xl font-bold tabular-nums tracking-tight text-foreground mt-1">
    €124,850.20
  </p>
  <p className="text-sm text-green-500 tabular-nums mt-0.5">
    +€8,320 · +7.1% all time
  </p>
</div>
```

### Pattern 3: Left-Border Accent for Status

**What it is:** Instead of colored background for KPI cards, use a thin left border (`border-l-2`) in green or red to signal positive/negative status while keeping the card mostly dark.

**Why it works:** Avoids the "traffic light" look of solid colored backgrounds. Subtler and more professional. Used by Bloomberg, Stripe's dashboard, many trading terminals.

**Concrete application — holding row with P&L context:**
```tsx
<div className={cn(
  "border-l-2 pl-3",
  pnlPositive ? "border-green-500" : pnlNegative ? "border-red-500" : "border-border"
)}>
  <p className="font-medium text-sm">{ticker}</p>
  <p className="text-xs text-muted-foreground">{name}</p>
</div>
```

### Pattern 4: Section Headers with Dividers + Actions Inline

**What it is:** Section headers use a consistent pattern: left-aligned label + right-aligned action. A thin rule or sufficient spacing separates sections.

**Why it generic apps avoid it:** They use Card components with CardHeader, which adds its own padding and borders.

**What premium apps do:** Flat sections inside a single card, or section labels that are flush with content with a thin rule below.

**Concrete pattern:**
```tsx
<div className="flex items-center justify-between py-3 border-b border-border/50">
  <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
    Holdings
  </h2>
  <Button variant="ghost" size="sm">Add Transaction</Button>
</div>
```

This avoids the nested Card inside Card inside Card look that screams "shadcn template."

### Pattern 5: Sticky Sidebar with Active-State Left Accent

**What it is:** Navigation active state uses a left border accent (`border-l-2 border-primary`) instead of a background highlight (`bg-accent`).

**Why it's different:** Linear, GitHub, Vercel all use this pattern. It's more minimal and works better on dark backgrounds where `bg-accent` reads as a grey blob.

**Current code uses:**
```tsx
pathname.startsWith(href) ? "bg-accent text-accent-foreground" : ...
```

**Replace with:**
```tsx
pathname.startsWith(href)
  ? "border-l-2 border-primary text-foreground pl-[10px]"  // pl compensates for border width
  : "border-l-2 border-transparent text-muted-foreground hover:text-foreground pl-[10px]"
```

---

## 3. Typography and Spacing: Concrete Values

### The Font Stack (No Changes Needed)

The app already uses Geist Sans (`--font-geist-sans`) and Geist Mono (`--font-geist-mono`) via `globals.css`. This is a good choice — Geist is clean, modern, and designed by Vercel for data-dense UIs. **Do not change the font family.**

However, Geist's OpenType features are underused. Add these to `globals.css`:

```css
@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground;
    font-feature-settings: "kern" 1, "liga" 1;
  }
  /* Apply tabular nums to all numeric data contexts */
  .tabular {
    font-variant-numeric: tabular-nums;
    font-feature-settings: "tnum" 1;
  }
}
```

### Tabular Numbers: The Single Highest-Impact Fix

Apply `font-variant-numeric: tabular-nums` (Tailwind: `tabular-nums` class) to **every number in the app** — prices, P&L, percentages, KPI values, table cells.

This one change makes financial data look immediately more professional because:
- Numbers in a column align on their digit positions, not character widths
- Values don't visually "jump" when they update
- Columns with mixed values (e.g., 1.2x and 14.8x P/E) don't have ragged edges

**Tailwind:** Add `tabular-nums` class directly, or apply globally to table cells:
```tsx
<TableCell className="text-right tabular-nums">12.4</TableCell>
```

### Typography Scale for Financial Hierarchy

Use this deliberate scale instead of ad-hoc text sizes:

| Use Case | Tailwind Classes |
|----------|-----------------|
| Hero metric (portfolio value) | `text-4xl font-bold tracking-tight tabular-nums` |
| Primary KPI value (card) | `text-2xl font-semibold tabular-nums` |
| Secondary KPI value | `text-lg font-medium tabular-nums` |
| Table primary column (ticker, name) | `text-sm font-medium` |
| Table numeric cell (price, P&L) | `text-sm tabular-nums` |
| Table secondary KPI cell (P/E, P/B) | `text-xs tabular-nums text-muted-foreground` |
| Section label / category | `text-xs font-semibold uppercase tracking-wider text-muted-foreground` |
| Label above KPI | `text-xs text-muted-foreground` (no uppercase needed here) |
| Timestamp / metadata | `text-xs text-muted-foreground/70` |

### Spacing Rhythm

Use a consistent spacing scale. The current code mixes `py-3`, `px-4`, `p-2`, `gap-3`, `gap-4` somewhat arbitrarily. Settle on:

- **Section gaps:** `gap-4` (16px) between major sections
- **Card internal padding:** `p-4` on mobile, `p-5` or `p-6` on desktop — NOT both `py-3` and `px-4` separately unless intentional
- **Table row height:** 40px minimum. Avoid cramped `py-1` rows. Use `py-2.5` or `py-3` per cell.
- **KPI card internal:** `p-4` (not the current `py-3` / `px-4` / `py-0` pattern which creates uneven padding)
- **Hero section top margin:** Add `pt-6 pb-2` before the hero metric, not standard card padding

### Letter Spacing

- `tracking-tight` on large numbers — tighter tracking at large sizes looks intentional
- `tracking-wider` on category labels / section headers — standard fintech convention
- `tracking-normal` everywhere else — do not add tracking to body text or table cells

---

## 4. Mobile-First Financial Data Display

### The Core Problem: 11 Table Columns at 375px

The current `HoldingsTable` has 11 columns (Ticker, Qty, Avg Cost, Current Price, P&L, P&L%, P/E, P/B, Div Yield, D/E, EV/EBITDA). This cannot display usably on 375px. The current `overflow-x-auto` solution creates horizontal scroll — research confirms this is the worst UX option for mobile.

**The right mobile pattern: Stacked card rows + desktop table**

Use two completely different layouts with a responsive switch:

```tsx
{/* Mobile: card-per-holding */}
<div className="flex flex-col divide-y divide-border md:hidden">
  {holdings.map(row => <HoldingMobileCard key={row.ticker} row={row} />)}
</div>

{/* Desktop: full table */}
<div className="hidden md:block overflow-x-auto">
  <Table>...</Table>
</div>
```

### HoldingMobileCard Layout

Each mobile card should contain exactly the data that matters for a quick portfolio check:

```
┌─────────────────────────────────────┐
│ AAPL            ↑ +€320  +4.2%      │
│ Apple Inc.      187.50 USD          │
│ 10 shares · avg 155.20              │
│ P/E 28.4 · P/B 42.1 · Yield 0.5%  │
└─────────────────────────────────────┘
```

**Key principles:**
- Ticker + company name (if available) on the left, P&L on the right — primary scan row
- Current price on right second line, position details on left
- KPIs compressed to one line in muted smaller text
- Color on P&L only (green/red), everything else neutral
- No table header row needed — context is obvious per card
- Touch target height: minimum 64px per card row (tappable to open DCF)

**Tailwind pattern:**
```tsx
<Link href={`/dcf/${row.ticker}`} className="flex flex-col px-4 py-3 hover:bg-muted/30 transition-colors">
  <div className="flex items-baseline justify-between">
    <span className="text-sm font-semibold">{row.ticker}</span>
    <span className={cn("text-sm font-medium tabular-nums", pnlClass)}>
      {pnlSign}{row.unrealizedPnl} {row.currency}
    </span>
  </div>
  <div className="flex items-baseline justify-between mt-0.5">
    <span className="text-xs text-muted-foreground">{row.quantity} shares · avg {row.avgCost}</span>
    <span className={cn("text-xs tabular-nums", pnlClass)}>{pnlSign}{row.unrealizedPnlPct}%</span>
  </div>
  <div className="flex gap-3 mt-1.5 text-xs text-muted-foreground tabular-nums">
    <span>P/E {formatKpi(row.peRatio)}</span>
    <span>P/B {formatKpi(row.pbRatio)}</span>
    <span>D/E {formatKpi(row.debtEquity)}</span>
  </div>
</Link>
```

### Desktop Table Enhancements

For the desktop table that stays, apply:
1. **Sticky first column** — ticker column stays when scrolling right
2. **Column grouping** — a subtle visual break (extra padding or `border-l border-border/30`) before the KPI columns
3. **Right-align all numbers** — already partially done; apply universally
4. **Tabular nums everywhere** — add `tabular-nums` to all `TableCell` with numbers
5. **Muted secondary columns** — KPI columns (P/E, P/B, etc.) use `text-xs text-muted-foreground` to visually de-emphasize relative to P&L

**Sticky first column CSS:**
```tsx
<TableHead className="sticky left-0 bg-card z-10">Ticker</TableHead>
// ...
<TableCell className="sticky left-0 bg-card z-10 font-medium">{ticker}</TableCell>
```

### KPI Cards on Mobile

The current `DepotKpiCards` uses `grid-cols-2` on mobile. This is correct but the cards are too small and the numbers too small. Fix:

- Hero card (Market Value or Total Return) should be `col-span-2` — full width, larger number
- Supporting cards below in `grid-cols-2`
- Primary KPI value: `text-2xl` not `text-sm` — this is the whole point of a KPI card

```tsx
{/* Hero card — full width */}
<div className="col-span-2 flex flex-col bg-card rounded-lg p-4 border border-border/50">
  <p className="text-xs uppercase tracking-wider text-muted-foreground">Market Value</p>
  <p className="text-3xl font-bold tabular-nums tracking-tight mt-1">€124,850</p>
  <p className="text-sm text-green-500 tabular-nums mt-0.5">+€8,320 · +7.1%</p>
</div>

{/* Supporting cards — half width */}
<div className="bg-card rounded-lg p-3 border border-border/50">
  <p className="text-xs text-muted-foreground">Invested</p>
  <p className="text-lg font-semibold tabular-nums mt-0.5">€116,530</p>
</div>
```

### Horizontal Scroll: When to Use It Anyway

For the KPI section of a holdings row on desktop — where column count is genuinely useful — horizontal scroll is acceptable with:
1. Sticky first column (ticker) absolutely required
2. Visual gradient fade on the right edge indicating more columns: `after:absolute after:right-0 after:inset-y-0 after:w-8 after:bg-gradient-to-l after:from-card after:to-transparent`
3. Scroll indicator text "Scroll for KPIs →" rendered as `<p className="text-xs text-muted-foreground text-right pr-2 py-1 md:hidden">`

---

## 5. Component Composition Techniques

### Technique 1: Replace Card with Flat Section Patterns

The generic look comes from nesting `<Card><CardHeader><CardTitle>` for every section. Replace with flat sections inside a containing element:

```tsx
{/* Generic way — produces the "shadcn template" look */}
<Card>
  <CardHeader>
    <CardTitle>Holdings</CardTitle>
  </CardHeader>
  <CardContent>
    <HoldingsTable />
  </CardContent>
</Card>

{/* Premium way — flat, controlled, distinctive */}
<div className="rounded-lg border border-border/50 bg-card overflow-hidden">
  <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
    <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Holdings</h2>
    <AddTransactionButton />
  </div>
  <HoldingsTable />
</div>
```

The key differences:
- `overflow-hidden` on the container clips the table to the rounded corners
- Border opacity at `/50` rather than full — softer in dark mode
- Section header is semantic markup, not a Card component

### Technique 2: Stat Strip Pattern

A horizontal strip of stats separated by vertical dividers — used by Stripe, Linear, GitHub for summary metrics.

```tsx
<div className="flex divide-x divide-border/50 border-b border-border/50">
  {stats.map(stat => (
    <div key={stat.label} className="flex-1 px-4 py-3 min-w-0">
      <p className="text-xs text-muted-foreground truncate">{stat.label}</p>
      <p className="text-base font-semibold tabular-nums mt-0.5 truncate">{stat.value}</p>
    </div>
  ))}
</div>
```

This replaces the grid of KPI cards with a cohesive strip that reads as a unit. Works well for per-depot summary at the top of a depot page.

### Technique 3: Inline Trend Badge

For sparklines (planned feature), the pattern is: number + direction icon + percentage change, all inline in a table cell or card:

```tsx
<div className="flex items-center gap-1.5 tabular-nums">
  <TrendingUp className="h-3 w-3 text-green-500 shrink-0" />
  <span className="text-green-500 text-xs">+4.2%</span>
</div>
```

The icon + text as a single unit is more scannable than an arrow character.

### Technique 4: Bordered List (Replacing Table for Mobile)

For watchlist and holdings on mobile, a bordered list reads better than a table:

```tsx
<ul className="divide-y divide-border/50">
  {items.map(item => (
    <li key={item.id} className="hover:bg-muted/20 transition-colors">
      {/* card content */}
    </li>
  ))}
</ul>
```

`divide-y divide-border/50` creates the separator lines without Cards. Much lighter visually.

### Technique 5: Status Indicator Dots

Replace text badges like "positive" / "negative" with small color dots for compact rows:

```tsx
<div className="flex items-center gap-2">
  <span className={cn(
    "h-1.5 w-1.5 rounded-full shrink-0",
    isPositive ? "bg-green-500" : "bg-red-500"
  )} />
  <span className={cn("text-sm tabular-nums", colorClass)}>{value}</span>
</div>
```

### Technique 6: Navigation Collapse Pattern (Mobile-First)

Remove the bottom nav entirely (already planned). The mobile navigation model:
- Hamburger icon top-left (already implemented as Sheet)
- Active page title center of top bar (currently shows "Depot Manager" always — make it the page name)
- Contextual action button top-right (e.g., "Add" on holdings page)

```tsx
{/* Mobile top bar — replace generic branding with context */}
<div className="flex md:hidden h-14 items-center px-4 border-b border-border sticky top-0 bg-background/80 backdrop-blur z-10">
  <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(true)}>
    <Menu className="h-5 w-5" />
  </Button>
  <span className="font-semibold text-foreground ml-3 flex-1">{pageTitle}</span>
  {headerAction}
</div>
```

The `bg-background/80 backdrop-blur` gives the frosted glass top bar that is standard in premium mobile apps (Linear, Raycast, Bear).

---

## 6. Real-World Fintech References Worth Studying

These apps achieve the premium look and are accessible for reference:

### Fey (fey.app)
- Richly designed dark-mode stock portfolio app for macOS/web
- Pattern to study: data-dense layout that doesn't feel crowded, large hero numbers, minimal decoration
- Key takeaway: they use thin borders and muted text for secondary data, making primary data stand out by contrast

### Linear (linear.app)
- Not fintech but the canonical example of "shadcn-but-actually-designed"
- Pattern to study: left-border active nav state, flat section headers, keyboard-friendly dense lists
- Key takeaway: density is not the enemy — bad density is. Every row is compact but has clear visual structure.

### Stripe Dashboard
- Pattern to study: stat strips across the top, data table with status indicators, sidebar with restrained active states
- Key takeaway: they use monospace font for financial numbers specifically, proportional for everything else

### Snowball Analytics (snowball-analytics.com)
- Direct competitor in the portfolio tracker space
- Pattern to study: allocation breakdown, mobile layout, dashboard hierarchy
- Key takeaway: hero number is always portfolio value, everything else is context

### Robinhood Web
- Pattern to study: minimal 4-color system (white, black, green, red), large portfolio chart as hero element
- Key takeaway: the line chart IS the product — make it prominent, not buried in a card

---

## 7. Anti-Patterns to Avoid

### Anti-Pattern 1: Card-in-Card-in-Card Nesting

**What goes wrong:** Every section gets a `<Card>` which gets `<CardHeader>` and `<CardContent>`. This adds 3 layers of padding and borders that compound into visual noise.

**Instead:** Use flat sections inside one containing border. Only use `<Card>` for truly standalone floating elements.

### Anti-Pattern 2: Uniform Type Sizes

**What goes wrong:** Section headers in `text-sm`, values in `text-sm`, labels in `text-xs`. Everything is essentially the same size. The eye can't find the important number.

**Instead:** Make primary data large. If a value matters, it should be `text-2xl` at minimum.

### Anti-Pattern 3: Full Opacity Borders Everywhere

**What goes wrong:** Dark mode with full-opacity borders (`border-border` at 10% opacity is already semi-transparent in the current theme) — but using them everywhere creates a grid of boxes that all look the same.

**Instead:** Vary border opacity and placement intentionally. `border-border/30` for subtle section dividers, `border-border/70` for important container boundaries.

### Anti-Pattern 4: Same Action Verb for Everything

**What goes wrong:** "Add" buttons everywhere — "Add Transaction", "Add to Watchlist", "Add Depot". All look the same.

**Instead:** Contextual labels + placement. Primary actions can use icon-only with tooltip on desktop. Mobile uses the FAB (floating action button) pattern or the top-right button in the top bar.

### Anti-Pattern 5: Skeleton Loaders on Every Field

**What goes wrong:** The SWR loading pattern shows skeletons per-cell in the table: `{isLoading && row.peRatio === null ? <Skeleton className="h-4 w-10 ml-auto" /> : ...}`. This creates a visual mess during loading where some cells are skeletons, some have data.

**Instead:** Load skeleton at the row level (entire row shimmers) or add a subtle opacity transition. Per-cell skeletons in a table row are distracting.

### Anti-Pattern 6: `N/A` as Plain Text

**What goes wrong:** Missing KPI data shows as plain `N/A` in the same text color as real data. Users can't distinguish "no data" from "data is zero."

**Instead:** Show `N/A` (or `—`) in `text-muted-foreground/50` — more muted than regular muted text, clearly indicating absence.

### Anti-Pattern 7: Horizontal Scroll Without Visual Cue

**What goes wrong:** Table with `overflow-x-auto` has no indicator that more columns exist. Users on mobile think the table is complete.

**Instead:** Add a right-edge gradient fade AND a small "scroll for more →" text indicator that only appears on mobile.

### Anti-Pattern 8: Generic "active" bg-accent State

**What goes wrong:** Active nav state uses `bg-accent` background fill — the default shadcn sidebar pattern. Creates a grey-blob active state that looks like every Next.js template.

**Instead:** Left border accent (`border-l-2 border-primary`) with slightly brighter text. Eliminates the floating rectangle effect.

---

## 8. CSS Variable Enhancements for Dark Mode

The current dark mode theme is solid (uses OKLCH, good contrast ratios). Add these utility tokens to `globals.css` for consistent premium treatment:

```css
.dark {
  /* existing vars... */

  /* Semantic tokens for financial data */
  --positive: oklch(0.65 0.15 142);    /* green-500 equivalent */
  --negative: oklch(0.65 0.2 22);      /* red-500 equivalent */
  --neutral-data: var(--muted-foreground);

  /* Surface hierarchy */
  --surface-0: var(--background);      /* page background */
  --surface-1: var(--card);            /* card surface */
  --surface-2: oklch(0.245 0.042 265); /* slightly elevated surface */

  /* Border hierarchy */
  --border-subtle: oklch(1 0 0 / 6%);  /* very subtle dividers */
  --border-default: oklch(1 0 0 / 10%); /* current --border */
  --border-strong: oklch(1 0 0 / 18%); /* container boundaries */
}
```

Apply via Tailwind using the CSS variable directly:
```tsx
<div className="border" style={{ borderColor: 'var(--border-strong)' }}>
```

Or register as Tailwind utilities in `globals.css`:
```css
@layer utilities {
  .border-subtle { border-color: var(--border-subtle); }
  .border-strong { border-color: var(--border-strong); }
  .text-positive { color: var(--positive); }
  .text-negative { color: var(--negative); }
}
```

---

## 9. Specific Recommendations Per Feature Area

### Dashboard Page (new, being built)

- **Layout:** Bento grid. Not uniform cards. Portfolio value gets 2/3 width at minimum on desktop.
- **Mobile layout:** Vertical stack: hero value → P&L strip → allocation mini-chart → depot list
- **Hero:** `text-4xl font-bold tabular-nums` portfolio total, green/red delta beneath it
- **No more than 4-5 cards in the initial view** — restraint = premium

### Holdings Table (existing, improving)

- **Mobile:** Switch to stacked card list. Ticker + P&L on top row, secondary info below.
- **Desktop:** Keep table but add sticky first column, tabular-nums, column grouping
- **KPI columns:** Visually de-emphasize with `text-xs text-muted-foreground/80` — they are supporting data
- **Loading state:** Row-level skeleton, not cell-level

### Watchlist (existing, improving)

- **Current state:** Already using a table pattern similar to holdings
- **Mobile:** Same stacked card approach — ticker + tag chips + one key KPI per row
- **Desktop:** Table with ticker pinned left, tags as compact chips, KPIs right-aligned

### DCF Calculator (existing)

- **This page is naturally distinctive** — the dual display (auto vs. adjusted) is good design
- **Enhancement:** Make the intrinsic value vs. current price comparison the visual hero of the page
- **Show a clear green/red "Undervalued by X%" or "Overvalued by X%" badge** at top of the calculator

### Navigation Shell

- **Remove bottom nav** (already planned) — Sheet navigation from hamburger only
- **Mobile top bar:** `bg-background/80 backdrop-blur-md` for frosted glass effect
- **Add page title to mobile top bar** — currently shows "Depot Manager" always
- **Desktop sidebar active state:** `border-l-2 border-primary` instead of `bg-accent`
- **Desktop sidebar width:** 56 (14rem) is fine. Add `font-semibold text-xs uppercase tracking-wider text-muted-foreground/70 px-3 py-2` category labels if adding section grouping

---

## Summary: Implementation Priority Order

These changes are ordered by impact-to-effort ratio:

1. **Add `tabular-nums` to all financial numbers** — 30 minutes of find-replace, massive visual improvement
2. **Increase KPI card number sizes** — `text-sm font-bold` → `text-2xl font-semibold`, transforms cards from labels to statements
3. **Switch holdings to mobile-card / desktop-table** — biggest structural change but highest mobile impact
4. **Replace `bg-accent` active nav state with left-border accent** — 10 lines of change, eliminates the most visible "template" tell
5. **Add `backdrop-blur` to mobile top bar** — 1 line, looks immediately more premium
6. **Flatten Card-in-Card nesting** — refactor holdings/watchlist page structure
7. **Bento grid for dashboard** — can be done fresh during dashboard build

---

## Sources

- [Fintech design guide with patterns that build trust (2026) — Eleken](https://www.eleken.co/blog-posts/modern-fintech-design-guide)
- [Fintech Dashboard Design: How to make data look pretty — Merge Rocks](https://merge.rocks/blog/fintech-dashboard-design-or-how-to-make-data-look-pretty)
- [Tabular numbers in CSS — Sebastian De Deyne](https://sebastiandedeyne.com/tabular-numbers)
- [Data Table Design UX Patterns — Pencil & Paper](https://www.pencilandpaper.io/articles/ux-pattern-analysis-enterprise-data-tables)
- [Table Design UX Guide — Eleken](https://www.eleken.co/blog-posts/table-design-ux)
- [Stacked Lists: Best Pattern for Mobile Tables — UX Movement](https://uxmovement.com/mobile/stacked-lists-the-best-pattern-to-display-mobile-tables/)
- [Bento Grid Dashboard Design — Orbix Studio](https://www.orbix.studio/blogs/bento-grid-dashboard-design-aesthetics)
- [Top 10 FinTech Design Interfaces — Goodface Agency](https://goodface.agency/insight/top-10-fintech-product-interface-designs/)
- [Bento Grid Layouts with Tailwind CSS — DEV Community](https://dev.to/ibelick/creating-bento-grid-layouts-with-css-tailwind-css-26mo)
- [Geist Font OpenType Features — Lexington Themes](https://lexingtonthemes.com/blog/geist-opentype-features)
- [Best Fonts for Dense Dashboards — FontAlternatives](https://fontalternatives.com/blog/best-fonts-dense-dashboards/)
- [shadcn/ui Theming — Official Docs](https://ui.shadcn.com/docs/theming)
