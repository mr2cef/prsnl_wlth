# Style Guide: Depot Manager

**Visual reference:** [`docs/design/reference.html`](design/reference.html). Open it in a browser; it shows every building block in the real tokens, dark and light (`?theme=light`). New UI follows the reference. If the app and the reference disagree, fix one of them in the same PR.

Token values live only in `src/app/globals.css`. The rules for writing UI code are in `.claude/rules/react.md`.

---

## Direction

A tool for reading numbers, not a landing page. Quiet, dense where it helps, exact.

- Neutral grays with a slight warm tint (hue 90) instead of shadcn's blue slate.
- One accent, `brand` (ochre). It marks the active nav item, focus and the main chart line. Nothing else.
- `gain` and `loss` only for P&L, always with a sign so color is never the only cue. `warn` for incomplete data.
- IBM Plex Sans for text, IBM Plex Mono for tickers. Weights 400, 500, 600; nothing bolder.
- Radius 6 px for surfaces, 4 px for controls. Hairline borders instead of shadows. No gradients, no glow.
- Cards only for depots (one card = one object you can open). KPIs share one strip, tables sit on the page.

## Tokens

| Tailwind class                             | Token                         | Use                                                |
| ------------------------------------------ | ----------------------------- | -------------------------------------------------- |
| `bg-background`, `bg-card`, `bg-secondary` | `--background`, `--card`, …   | Page, raised surface, hover/active/skeleton        |
| `text-foreground`                          | `--foreground`                | Text, primary button                               |
| `text-muted-foreground`                    | `--muted-foreground`          | Labels, secondary text, ratios in tables           |
| `text-faint`                               | `--faint`                     | Axis labels, placeholders                          |
| `border-border`, `border-border-strong`    | `--border`, `--border-strong` | Hairlines; inputs, table head, totals              |
| `text-brand`, `border-brand`               | `--brand`                     | Active nav, focus ring (`--ring`), main chart line |
| `text-gain`, `text-loss`                   | `--gain`, `--loss`            | P&L only, via `gainLossClass()` / `colored`        |
| `text-warn`                                | `--warn`                      | Missing data, duplicates                           |
| `text-destructive`                         | `--destructive`               | Errors, destructive actions                        |
| `var(--chart-1…5)`                         | `--chart-*`                   | Series colors; `--chart-1` equals the brand        |

shadcn's own `accent` token is its hover surface, not our brand color. Tokens are `oklch`, so in Recharts write `var(--chart-1)`, never `hsl(var(--chart-1))`.

The app always runs in dark mode (`className="dark"` in `src/app/layout.tsx`, no switch). The light tokens are kept in sync so a switch only needs a toggle.

## UI building blocks

Use these instead of repeating Tailwind classes. They carry typography, colors, `tabular-nums` and N/A handling.

| Need                                                | Use                                                                                                                           | File                                   |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| App frame with sidebar and mobile sheet             | `<SidebarShell title nav footer>` (entries: `href` or `onClick`)                                                              | `src/components/sidebar-shell.tsx`     |
| Page title, subtitle, actions                       | `<PageHeader title description actions />`                                                                                    | `src/components/page-header.tsx`       |
| Section title with actions                          | `<SectionHeader title actions />`                                                                                             | `src/components/page-header.tsx`       |
| Small uppercase label above a group                 | `<GroupLabel>My depots</GroupLabel>`                                                                                          | `src/components/page-header.tsx`       |
| KPI strip and its loading state                     | `<KpiGrid kpis={[{ label, value, gainLoss?, hint?, note?, help? }]} className="grid-cols-…" />`, `<KpiGridSkeleton labels />` | `src/components/kpi-card.tsx`          |
| Page while loading (`loading.tsx` next to the page) | `<TableSkeleton rows? />`, `<DepotGridSkeleton cardClassName />`, real titles and labels                                      | `src/components/page-skeletons.tsx`    |
| Amount with currency / percentage with sign         | `<Money value currency colored? />`, `<Percent value colored? />`                                                             | `src/components/value.tsx`             |
| Gain/loss color on any element                      | `gainLossClass(value)`                                                                                                        | `src/lib/format.ts`                    |
| Dividend yield (fraction → %)                       | `formatYield(value)`                                                                                                          | `src/lib/format-kpi.ts`                |
| Message in a form or dialog                         | `<FormError />`, `<FormWarning />`, `<FormSuccess />` (`message` prop)                                                        | `src/components/form-message.tsx`      |
| Placeholder when there is no data yet               | `<EmptyState title description? action? />`                                                                                   | `src/components/empty-state.tsx`       |
| Small label: type, visibility, status, tag          | `<Tag tone?>` (`neutral`, `gain`, `loss`, `warn`, `brand`)                                                                    | `src/components/tag.tsx`               |
| Depot visibility                                    | `<DepotVisibility isPublic isShared />`                                                                                       | `src/components/depot-card.tsx`        |
| Time range of a chart                               | `<RangePicker value onChange options? />`                                                                                     | `src/components/range-picker.tsx`      |
| One of a few options                                | `<SegmentedControl label options value onChange />`                                                                           | `src/components/segmented-control.tsx` |
| Tiny trend line                                     | `<Sparkline values colored? fallback? />`                                                                                     | `src/components/sparkline.tsx`         |
| Recharts axes, grid, tooltip, colors, panel, legend | `AXIS_PROPS`, `GRID_PROPS`, `TOOLTIP_STYLE`, `CHART_COLORS`, `ChartPanel`, `ChartLegend`                                      | `src/components/chart-theme.tsx`       |
| Dates                                               | `formatDate(date)` → "04 Dec 2026"                                                                                            | `src/lib/format.ts`                    |

`Money` and `Percent` accept numbers and the Decimal strings the server sends, and show "N/A" for missing values. `Money colored` also adds the "+"; `compact` only in depot cards. Amounts in tables are never compact. Use `Tag`, not shadcn's `Badge`, which is a pill.

## Layout

- Page wrapper: `mx-auto max-w-7xl space-y-4 p-4 md:space-y-6 md:p-6`.
- Sidebar `w-56`, top bar and sidebar header `h-14`. The active nav item gets a 2 px brand bar on the left (`pl-[10px]` keeps the text in place).
- Mobile: the sidebar becomes a sheet from the left with 44 px touch targets.
- Breakpoints: mobile first from 375 px, `sm:` tablet, `md:` desktop, `lg:` wide grids.
