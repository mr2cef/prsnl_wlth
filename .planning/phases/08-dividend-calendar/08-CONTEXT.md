# Phase 8: Dividend Calendar - Context

**Gathered:** 2026-02-27
**Status:** Ready for planning

<domain>
## Phase Boundary

Display upcoming ex-dividend dates and estimated payouts for all stocks currently held across the user's depots. Data comes from the calendarEvents nightly job. Tickers with no calendar data are silently omitted.

</domain>

<decisions>
## Implementation Decisions

### Calendar layout
- Table/list layout sorted by ex-date (not calendar grid, not timeline)
- Flat list — no grouping by month or stock
- Columns: Stock (ticker/name), Ex-Date, Est. Payout
- Aggregated across all depots — one row per stock, no depot column
- Shares from multiple depots summed for payout calculation

### Payout display
- Show total estimated payout with per-share breakdown annotation (e.g., "×142 shares @ €1.20")
- Amounts displayed in the stock's native currency (no cross-currency conversion)
- No summary/totals row — mixed currencies make aggregation misleading
- Column header says "Est. Payout" — that's the only indicator of estimated nature, no per-row disclaimers

### Time horizon
- Forward window: next 3 months (90 days)
- Also show recent past dividends from last 30 days
- Past entries displayed in dimmed/muted style, clearly distinguished from upcoming
- Data refreshes via nightly job plus a manual refresh button on the page

### Empty & edge states
- "No upcoming dividends in the next 3 months." for all empty scenarios (no holdings, no dividends, empty depots)
- No differentiated empty states — same simple message regardless of reason
- Tickers with no calendar data silently omitted (per success criteria)

### Navigation
- Sidebar nav item ("Dividends" or "Dividend Calendar") alongside existing pages

### Claude's Discretion
- Exact table styling and spacing
- Manual refresh button placement and design
- How to format the per-share breakdown annotation
- Sort order for entries on the same ex-date
- Loading state design

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches consistent with the app's existing table patterns.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 08-dividend-calendar*
*Context gathered: 2026-02-27*
