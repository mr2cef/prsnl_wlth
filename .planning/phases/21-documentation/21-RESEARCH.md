# Phase 21: Documentation - Research

**Researched:** 2026-03-12
**Domain:** Technical writing — codebase audit and documentation authoring
**Confidence:** HIGH

## Summary

Phase 21 is a pure documentation phase. No new code is written. Two deliverables are required: a style guide (`.planning/STYLE-GUIDE.md`) that documents the visual/design system aspects not covered by the existing `CONVENTIONS.md`, and an expanded README.md database setup section that walks a developer from fresh clone to running app.

The research task is to audit existing source files and extract what is present but undocumented. All source material already exists in the codebase: `globals.css` contains the full OKLch color palette, `app-shell.tsx` contains the layout patterns, `schema.prisma` and `prisma/migrations/` contain everything needed for the database doc, and `.env.example` lists all required environment variables.

**Primary recommendation:** Write STYLE-GUIDE.md by transcribing what is actually in `globals.css` and the key layout/component source files. Write the README database section by walking the actual setup commands against the Prisma setup in `prisma.ts` and the migrations folder.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Create `.planning/STYLE-GUIDE.md` as a **separate file** from CONVENTIONS.md
- CONVENTIONS.md stays as-is (code patterns: tabular-nums, number formatting, data patterns, Prisma serialization)
- STYLE-GUIDE.md covers visual/design system aspects that CONVENTIONS.md doesn't (complementary, not overlapping)
- Update README.md with a thorough fresh-clone-to-running guide (overrides REQUIREMENTS.md which said `.planning/`)
- README database section covers: prerequisites, env vars, `prisma migrate deploy`, seed data (if any), verification steps
- Scope is practical setup only — not full dev workflow or schema overview
- Audience: any developer (not just the author); thorough — explains why, not just what; covers common pitfalls
- Format: text + code snippets only (no screenshots, no ASCII mockups)

### Claude's Discretion
- Determine what STYLE-GUIDE.md should cover by analyzing the codebase for visual patterns not yet documented in CONVENTIONS.md
- Likely candidates: color palette with actual values, dark mode CSS variable structure, component gallery with variants, page layout patterns, visual hierarchy rules

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DOC-01 | Style guide in `.planning/STYLE-GUIDE.md` documenting Tailwind/CSS conventions, color palette, component patterns | globals.css color audit complete; layout patterns extracted from app-shell.tsx and dashboard page; component inventory from src/components/ui/ |
| DOC-02 | Database migration/setup docs in README.md for fresh clones | schema.prisma and 8 migrations audited; env vars documented in .env.example; Prisma adapter pattern documented in prisma.ts; no seed script exists |
</phase_requirements>

---

## Standard Stack

This phase uses no new dependencies. It is a writing task against the existing project.

### Existing Assets to Document

| Asset | Path | Relevance |
|-------|------|-----------|
| CSS variables + OKLch palette | `src/app/globals.css` | Complete color system source of truth |
| Existing conventions | `.planning/CONVENTIONS.md` | Defines what NOT to repeat in STYLE-GUIDE.md |
| Database schema | `prisma/schema.prisma` | Authoritative model reference |
| Migrations | `prisma/migrations/` (8 migrations) | Migration history; `deploy` vs `reset` semantics |
| Prisma adapter | `src/lib/prisma.ts` | Shows DATABASE_URL usage and adapter config |
| Environment template | `.env.example` | 5 required env vars |
| App shell | `src/components/app-shell.tsx` | Sidebar/layout patterns |
| Root layout | `src/app/layout.tsx` | Theme provider (dark default, no system theme) |
| shadcn components | `src/components/ui/` | 18 installed components |

---

## Architecture Patterns

### What CONVENTIONS.md Already Covers (DO NOT REPEAT in STYLE-GUIDE.md)

These are documented and must not be duplicated:
- `tabular-nums` usage and where to apply it
- `formatCurrency()`, `formatNumber()`, `formatCompact()`, `formatKpi()` usage
- Gain/loss colors (`text-green-500`, `text-emerald-500`, `text-red-500`, `text-muted-foreground`)
- Typography scale (text sizes by context)
- Card structure with JSX example
- Icon sizing table
- Rounding classes table
- Responsive breakpoints and grid patterns
- Spacing scale
- Color system summary (one-liner: OKLch, semantic tokens, dark mode default)
- Prisma Decimal serialization patterns
- SWR-style caching pattern
- Null handling with `formatKpi()`

### What STYLE-GUIDE.md Should Cover (Gaps in Existing Documentation)

**1. Color Palette — Actual Values**

CONVENTIONS.md says "OKLch color space with full light/dark mode" but never lists the actual values. STYLE-GUIDE.md should document the full palette from `globals.css`:

Light mode:
```css
--background: oklch(1 0 0);                          /* pure white */
--foreground: oklch(0.129 0.042 264.695);            /* near-black blue-slate */
--card: oklch(1 0 0);                                /* same as background */
--card-foreground: oklch(0.129 0.042 264.695);
--popover: oklch(1 0 0);
--popover-foreground: oklch(0.129 0.042 264.695);
--primary: oklch(0.208 0.042 265.755);               /* dark blue */
--primary-foreground: oklch(0.984 0.003 247.858);    /* near-white */
--secondary: oklch(0.968 0.007 247.896);             /* very light blue-gray */
--secondary-foreground: oklch(0.208 0.042 265.755);
--muted: oklch(0.968 0.007 247.896);
--muted-foreground: oklch(0.554 0.046 257.417);      /* medium gray-blue */
--accent: oklch(0.968 0.007 247.896);
--accent-foreground: oklch(0.208 0.042 265.755);
--destructive: oklch(0.577 0.245 27.325);            /* red */
--border: oklch(0.929 0.013 255.508);
--input: oklch(0.929 0.013 255.508);
--ring: oklch(0.704 0.04 256.788);
```

Dark mode (set on `.dark` class, defaults via `ThemeProvider defaultTheme="dark"`):
```css
--background: oklch(0.129 0.042 264.695);
--foreground: oklch(0.984 0.003 247.858);
--card: oklch(0.208 0.042 265.755);
--popover: oklch(0.208 0.042 265.755);
--primary: oklch(0.929 0.013 255.508);
--secondary: oklch(0.279 0.041 260.031);
--muted: oklch(0.279 0.041 260.031);
--muted-foreground: oklch(0.704 0.04 256.788);
--accent: oklch(0.279 0.041 260.031);
--destructive: oklch(0.704 0.191 22.216);
--border: oklch(1 0 0 / 10%);
--input: oklch(1 0 0 / 15%);
--ring: oklch(0.551 0.027 264.364);
```

Chart colors (differ significantly between light/dark — both must be shown):
```css
/* Light */
--chart-1: oklch(0.646 0.222 41.116);   /* orange */
--chart-2: oklch(0.6 0.118 184.704);    /* teal */
--chart-3: oklch(0.398 0.07 227.392);   /* blue-gray */
--chart-4: oklch(0.828 0.189 84.429);   /* yellow */
--chart-5: oklch(0.769 0.188 70.08);    /* amber */

/* Dark */
--chart-1: oklch(0.488 0.243 264.376);  /* blue-violet */
--chart-2: oklch(0.696 0.17 162.48);    /* green */
--chart-3: oklch(0.769 0.188 70.08);    /* amber */
--chart-4: oklch(0.627 0.265 303.9);    /* purple */
--chart-5: oklch(0.645 0.246 16.439);   /* red-orange */
```

Sidebar tokens (separate group — sidebar has its own semantic token set):
```css
/* Light */
--sidebar: oklch(0.984 0.003 247.858);
--sidebar-foreground: oklch(0.129 0.042 264.695);
--sidebar-primary: oklch(0.208 0.042 265.755);
--sidebar-accent: oklch(0.968 0.007 247.896);
--sidebar-border: oklch(0.929 0.013 255.508);
--sidebar-ring: oklch(0.704 0.04 256.788);

/* Dark */
--sidebar: oklch(0.208 0.042 265.755);
--sidebar-foreground: oklch(0.984 0.003 247.858);
--sidebar-primary: oklch(0.488 0.243 264.376);
--sidebar-accent: oklch(0.279 0.041 260.031);
--sidebar-border: oklch(1 0 0 / 10%);
--sidebar-ring: oklch(0.551 0.027 264.364);
```

**2. Dark Mode Architecture**

Not documented anywhere currently:
- App is dark-by-default (`defaultTheme="dark"`, `enableSystem={false}`)
- Dark mode applied via `.dark` class on `<html>` (set by `next-themes`)
- Tailwind custom variant: `@custom-variant dark (&:is(.dark *))`
- `suppressHydrationWarning` on `<html>` prevents hydration mismatch from theme class
- No light/dark toggle exposed to users — dark is the only supported theme
- All component work should use semantic tokens (`bg-background`, `text-foreground`, etc.), never raw OKLch values in components

**3. Radius System**

Base radius is `0.625rem` (defined as `--radius`). Tailwind tokens compute from it:
```css
--radius-sm:  calc(var(--radius) - 4px);   /* ~0.375rem */
--radius-md:  calc(var(--radius) - 2px);   /* ~0.5rem */
--radius-lg:  var(--radius);               /* 0.625rem */
--radius-xl:  calc(var(--radius) + 4px);   /* ~0.875rem */
--radius-2xl: calc(var(--radius) + 8px);   /* ~1.125rem */
```

CONVENTIONS.md documents which classes to use (`rounded-xl`, `rounded-md`, etc.) but not why or what the base radius value is.

**4. Page Layout Patterns**

Not documented in CONVENTIONS.md. From `app-shell.tsx` and `dashboard/page.tsx`:

```tsx
// Standard page wrapper
<div className="p-4 md:p-6 space-y-4 md:space-y-6">

// Page title block
<h1 className="text-2xl font-bold text-foreground">Page Title</h1>
<p className="text-muted-foreground text-sm mt-1">Subtitle text</p>

// Section with header + action button
<div className="flex items-center justify-between mb-3">
  <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
    Section Name
  </h2>
  <Button size="sm" variant="outline">Action</Button>
</div>
```

App shell layout:
```tsx
// Full-height two-column: sidebar (w-56) + scrollable main
<div className="flex h-[100dvh] bg-background">
  <aside className="hidden md:flex w-56 border-r border-border flex-col">
    ...
  </aside>
  <main className="flex-1 overflow-auto">
    {/* Mobile top bar — sticky, 14px height, backdrop blur */}
    <div className="flex md:hidden h-14 items-center px-4 border-b border-border sticky top-0 bg-background/80 backdrop-blur-md z-10">
    ...
    </div>
    {children}
  </main>
</div>
```

Active nav link pattern (left border indicator):
```tsx
pathname.startsWith(href)
  ? "border-l-2 border-primary text-foreground bg-accent/30 pl-[10px]"
  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
```

**5. shadcn/ui Component Inventory**

Not documented anywhere. Installed components (from `src/components/ui/`):
`alert-dialog`, `avatar`, `badge`, `button`, `card`, `chart`, `dialog`, `dropdown-menu`, `form`, `input`, `label`, `select`, `separator`, `sheet`, `skeleton`, `switch`, `table`, `textarea`

Note: `chart.tsx` is the Recharts wrapper from shadcn — used for `AreaChart`, `BarChart`, `PieChart` etc. Uses `chart-1` through `chart-5` tokens automatically.

**6. Font Setup**

`layout.tsx` imports from `next/font/google` (Inter) but `globals.css` maps `--font-sans` to `--font-geist-sans` and `--font-mono` to `--font-geist-mono`. CONVENTIONS.md mentions Geist but the root layout uses Inter — this discrepancy should be noted in the style guide. In practice the CSS variable wins (Geist applies).

---

### DOC-02: Database Setup — What the README Needs

The current README database section is minimal (3 commands, no context). The expanded section needs:

**Prerequisites:**
- Node.js (project uses `next: 16.1.6`, requires Node 18+)
- npm (project uses npm, not pnpm despite lock file)

**Environment setup:**
- Copy `.env.example` to `.env`
- All 5 variables explained:
  - `DATABASE_URL` — SQLite file path; `file:./dev.db` is correct for local dev; the `file:` prefix is stripped by `prisma.ts` before passing to the better-sqlite3 adapter
  - `BETTER_AUTH_SECRET` — must be 32+ random characters; generates session tokens
  - `BETTER_AUTH_URL` — base URL of the app; used for callback URLs in Better Auth
  - `NEXT_PUBLIC_APP_URL` — public URL exposed to client; matches `BETTER_AUTH_URL` in local dev
  - `FINNHUB_API_KEY` — optional for stock data (app degrades gracefully); get free key at finnhub.io

**Prisma setup:**
- `npm install` first (generates Prisma client into `src/generated/prisma/`)
- `npx prisma migrate deploy` runs all 8 migrations in order; creates `dev.db` if not present
- Why `deploy` not `migrate dev`: `deploy` applies existing migrations without creating new ones; correct for clones and CI

**No seed data:**
- There is no `prisma/seed.ts` or seed script
- First user must be created via the app's registration flow or admin panel
- Worth noting how to create the first admin user (this is an app-specific pitfall)

**Verification:**
- `npx prisma studio` to inspect the database
- `npm run dev` then visit http://localhost:3000

**Common pitfalls:**
1. Forgetting `npm install` before `prisma migrate deploy` — Prisma client not generated
2. `DATABASE_URL` path relative to project root, not to `prisma/` directory
3. `BETTER_AUTH_SECRET` too short causes runtime errors
4. Pulling new commits that include migrations — must re-run `npx prisma migrate deploy`
5. `prisma migrate reset` destroys all data — only for local dev reset, never production

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Color value lookup | Custom palette file | Direct from `globals.css` | globals.css is the single source of truth |
| Admin user creation doc | Custom scripts | App UI + README note | No seed script exists; app handles first-user flow |

---

## Common Pitfalls

### Pitfall 1: Overlap with CONVENTIONS.md
**What goes wrong:** STYLE-GUIDE.md duplicates content already in CONVENTIONS.md (e.g., typography scale, card patterns, responsive grids).
**Why it happens:** The two files cover adjacent territory.
**How to avoid:** STYLE-GUIDE.md focuses on visual design system (colors, tokens, dark mode, layout shells). CONVENTIONS.md covers code patterns (formatting, tabular-nums, data handling). When in doubt: if it involves writing JSX/TS code, it belongs in CONVENTIONS.md.

### Pitfall 2: Documenting the Wrong Font
**What goes wrong:** Documenting Inter as the app font (from root layout.tsx) when Geist actually renders.
**Why it happens:** `layout.tsx` imports Inter via `next/font/google`, but `globals.css` overrides `--font-sans` with `--font-geist-sans`.
**How to avoid:** Note both: the CSS variable system uses Geist Sans/Mono; the root layout import of Inter is an artifact of `create-next-app` that is overridden.

### Pitfall 3: README instructions that don't match npm
**What goes wrong:** README says `pnpm install` (or shows pnpm commands from template).
**Why it happens:** Project has `pnpm-lock.yaml` from scaffolding but the team uses npm.
**How to avoid:** All commands in the database setup section must use `npm`, not pnpm or yarn.

### Pitfall 4: Missing first-admin-user instructions
**What goes wrong:** Fresh clone gets to running state but can't create admin users without existing admin.
**Why it happens:** There is no seed script and no CLI user-creation tool.
**How to avoid:** README should explain how the first user is created and how to grant admin role (likely via direct SQL or Prisma Studio).

---

## Code Examples

### globals.css Dark Mode Structure
```css
/* Source: src/app/globals.css */

/* Light mode values — applied on :root */
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.129 0.042 264.695);
  /* ... */
}

/* Dark mode values — applied on .dark class */
.dark {
  --background: oklch(0.129 0.042 264.695);
  --foreground: oklch(0.984 0.003 247.858);
  /* ... */
}
```

### ThemeProvider Setup (dark-always)
```tsx
/* Source: src/app/layout.tsx */
<ThemeProvider
  attribute="class"
  defaultTheme="dark"
  enableSystem={false}
  disableTransitionOnChange
>
```

### Standard Page Container
```tsx
/* Source: src/app/(app)/dashboard/page.tsx */
<div className="p-4 md:p-6 space-y-4 md:space-y-6">
  <div>
    <h1 className="text-2xl font-bold text-foreground">Page Title</h1>
    <p className="text-muted-foreground text-sm mt-1">Subtitle</p>
  </div>
  <section>
    <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
      Section Name
    </h2>
    {/* content */}
  </section>
</div>
```

### Database Setup Commands (verified)
```bash
# Source: .env.example, prisma/schema.prisma, prisma/migrations/
cp .env.example .env
# edit .env — fill in BETTER_AUTH_SECRET and FINNHUB_API_KEY

npm install
npx prisma migrate deploy
npm run dev
```

---

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| README is create-next-app boilerplate | README will have thorough DB setup section | New devs can onboard without asking |
| Color values undocumented | Full OKLch palette in STYLE-GUIDE.md | Consistent color usage when adding components |
| Layout patterns implicit in code | Explicit page layout patterns documented | New pages follow established shell patterns |

---

## Open Questions

1. **First admin user creation**
   - What we know: There is no seed script. Better Auth manages users in the `user` table. The `role` field is a string defaulting to `"user"`.
   - What's unclear: How is the first admin user created on a fresh clone? Is there a registration flow? Is there a CLI script?
   - Recommendation: Inspect `src/app/(auth)/` and Better Auth config to find the registration path; document the exact steps in README. If the only path is Prisma Studio, say so explicitly.

2. **NEXT_PUBLIC_APP_URL vs BETTER_AUTH_URL**
   - What we know: Both are in `.env.example` as `http://localhost:3000`.
   - What's unclear: Which takes precedence? Are they ever different in production?
   - Recommendation: Document them as typically identical in local dev; note that `BETTER_AUTH_URL` is used for auth redirects while `NEXT_PUBLIC_APP_URL` is the client-visible URL.

---

## Validation Architecture

`nyquist_validation` is enabled in `.planning/config.json`.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.x |
| Config file | none detected (inline via package.json scripts) |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DOC-01 | STYLE-GUIDE.md exists at `.planning/STYLE-GUIDE.md` | manual-only | N/A — file existence check | ❌ Wave 0 (doc file, not code) |
| DOC-02 | README.md has expanded database section | manual-only | N/A — content review | ❌ Wave 0 (doc file, not code) |

**Manual-only justification:** Both requirements are documentation deliverables. There is no behavior to automate. Validation is by human review of the created files against the success criteria.

### Sampling Rate
- **Per task commit:** N/A — documentation tasks
- **Per wave merge:** Manual review: does the file exist? Does it cover the required topics?
- **Phase gate:** Both files exist and content covers success criteria before `/gsd:verify-work`

### Wave 0 Gaps
None — no test infrastructure gaps. Documentation phases do not require test files.

---

## Sources

### Primary (HIGH confidence)
- `src/app/globals.css` — complete OKLch color palette, radius system, dark mode structure
- `.planning/CONVENTIONS.md` — existing documented conventions (defines the gap to fill)
- `prisma/schema.prisma` — authoritative data model
- `prisma/migrations/` — 8 migration files confirming migration sequence
- `src/lib/prisma.ts` — DATABASE_URL handling and adapter config
- `.env.example` — all required environment variables
- `src/components/app-shell.tsx` — sidebar/layout patterns
- `src/app/layout.tsx` — ThemeProvider dark-default config
- `src/components/ui/` — installed shadcn component list
- `src/app/(app)/dashboard/page.tsx` — page layout patterns

### Secondary (MEDIUM confidence)
- `package.json` — Node/Next version constraints for prerequisites section

### Tertiary (LOW confidence)
None — all findings are from direct codebase inspection.

---

## Metadata

**Confidence breakdown:**
- DOC-01 content scope: HIGH — direct codebase audit; all gaps identified by diffing globals.css against CONVENTIONS.md
- DOC-02 content scope: HIGH — all required information is in .env.example, schema.prisma, migrations/, and prisma.ts
- Open questions: MEDIUM — first-admin-user path requires reading auth config (flagged for planner)

**Research date:** 2026-03-12
**Valid until:** Stable indefinitely — based on static codebase files, not external APIs
