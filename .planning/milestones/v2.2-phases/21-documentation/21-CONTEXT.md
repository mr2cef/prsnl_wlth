# Phase 21: Documentation - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Write a style guide and database setup documentation so any developer can orient themselves quickly. Two deliverables: STYLE-GUIDE.md (visual/design conventions) and an expanded README database setup section.

</domain>

<decisions>
## Implementation Decisions

### Style Guide (DOC-01)
- Create `.planning/STYLE-GUIDE.md` as a **separate file** from CONVENTIONS.md
- CONVENTIONS.md stays as-is (code patterns: tabular-nums, number formatting, data patterns, Prisma serialization)
- STYLE-GUIDE.md covers visual/design system aspects that CONVENTIONS.md doesn't (complementary, not overlapping)

### Claude's Discretion
- Determine what STYLE-GUIDE.md should cover by analyzing the codebase for visual patterns not yet documented in CONVENTIONS.md
- Likely candidates: color palette with actual values, dark mode CSS variable structure, component gallery with variants, page layout patterns, visual hierarchy rules
- Format: text + code snippets only (no screenshots, no ASCII mockups)

### Database Setup (DOC-02)
- Update README.md with a thorough fresh-clone-to-running guide (overrides REQUIREMENTS.md which said `.planning/`)
- Covers: prerequisites, env vars, `prisma migrate deploy`, seed data (if any), verification steps
- Scope is practical setup only — not full dev workflow or schema overview

### Audience & Tone
- Written for any developer (not just the author or friends)
- Thorough — explains why, not just what
- Covers common pitfalls

</decisions>

<specifics>
## Specific Ideas

- README already has a basic database section — expand it in-place rather than creating a new file
- CONVENTIONS.md was just created (commit fc47c6f) — no need to modify it, just complement it

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `.planning/CONVENTIONS.md`: Extensive code-level patterns already documented (tabular-nums, formatting, colors, typography, cards, icons, rounding, layout, responsive, data patterns)
- `src/app/globals.css`: OKLch color system with CSS custom properties, dark mode defaults
- `prisma/schema.prisma`: Full data model
- `prisma/migrations/`: 8 migrations from init to must_change_password

### Established Patterns
- All project documentation lives in `.planning/` (except README)
- shadcn/ui semantic tokens used throughout (background, foreground, primary, secondary, muted, accent, destructive)
- Chart colors: chart-1 through chart-5

### Integration Points
- README.md: Existing "Getting Started" and "Database Setup" sections to expand
- `.planning/STYLE-GUIDE.md`: New file, no conflicts

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 21-documentation*
*Context gathered: 2026-03-12*
