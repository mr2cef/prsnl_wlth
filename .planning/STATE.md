---
gsd_state_version: 1.0
milestone: v2.1
milestone_name: Analytics & Polish
status: requirements
last_updated: "2026-02-28"
progress:
  total_phases: 0
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-28)

**Core value:** Value investors can see what their money is actually worth relative to what they paid, enriched with the KPIs (P/E, P/B, DCF) that reveal whether a stock is truly cheap.
**Current focus:** Defining requirements for v2.1 Analytics & Polish

## Current Position

Phase: Not started (defining requirements)
Plan: —
Status: Defining requirements
Last activity: 2026-02-28 — Milestone v2.1 started

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [v2.0 research]: Multi-currency totals must be grouped by currency — never summed across currency boundaries
- [v2.0 research]: Dashboard must filter by `ownerId` only — not the visibility OR clause — to prevent shared depots inflating portfolio totals
- [v2.0 research]: CSV import requires duplicate detection on `(depotId, date, type, ticker, price, quantity)` before any writes
- [v2.0 research]: Bulk inserts must use `prisma.$transaction()` — never `Promise.all()` over single-row endpoint

### Pending Todos

- Add database migration step to initial setup (database)
- Delete dead code: src/components/watchlist-actions.tsx (superseded by Phase 9)
- Add thousand separator for all numbers through the app (ui)
- Dividends should count as return on investment — total return % and portfolio performance display (ui)
- Portfolio graph: dynamic Y axis + gray area should show cash (not invested capital) (ui)
- Performance graph should subtract cash from market value line (ui)
- Multicurrency support: all values computed in depot currency, except dividend calendar (ui)
- Stock analysis page per ticker: price chart, fundamentals, DCF, news — accessible from watchlist and holdings (ui)
- Fix bulk entry dialog too small on desktop; hide Bulk Entry + Import CSV buttons on mobile (ui)

### Blockers/Concerns

(None)

## Session Continuity

Last session: 2026-02-28
Stopped at: Milestone v2.1 started — defining requirements
Resume file: None
