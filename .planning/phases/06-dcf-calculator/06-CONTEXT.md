# Phase 6: DCF Calculator - Context

**Gathered:** 2026-02-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Users can compute an intrinsic value estimate for any stock using a three-stage DCF model, with inputs auto-populated from fundamentals, user-adjustable and saved persistently per (user, ticker), displayed as a side-by-side "API defaults vs Your inputs" comparison with full margin of safety output. Entry/exit for portfolio and watchlist stocks, but navigable for any ticker via direct URL.

</domain>

<decisions>
## Implementation Decisions

### Entry point & layout
- Dedicated page at `/dcf/[ticker]` — full page, bookmarkable URL
- Accessible via direct URL for any ticker (not restricted to holdings or watchlist)
- Holdings rows AND watchlist entries both get a contextual DCF button/link
- Two-column layout: inputs panel on the left, live-updating results panel on the right

### Input fields & model shape
- Three-growth-rate model: near-term rate + mid-term rate + terminal growth rate
- Two explicit year-count inputs: Stage 1 years and Stage 2 years (then terminal runs forever)
- Base FCF is visible and editable — critical for the "Data unavailable — enter manually" fallback
- All inputs are number fields only (no sliders) — value investors prefer exact numbers

### Dual display (API defaults vs Your inputs)
- Results panel shows two columns side by side: "API Defaults" | "Your Inputs"
- When no overrides exist: both columns show the same value, "Your Inputs" column is grayed out with "No overrides yet"
- Each column shows: intrinsic value per share, margin of safety % and $ amount, upside/downside to current price
- When FCF data is unavailable: banner reads "Data unavailable — enter FCF manually"; FCF input is highlighted; results compute once FCF is entered by user

### Save & reset behavior
- Auto-save on change with debounce — no explicit save button
- Subtle "Saved" status indicator near the inputs, fades after a moment
- "Reset to API data" button located in the inputs panel (near top or bottom)
- Reset is instant, no confirmation dialog

### Claude's Discretion
- Exact debounce duration for auto-save
- Precise placement of "Reset to API data" button (top vs bottom of inputs panel)
- Default values for Stage 1 / Stage 2 years when no API data exists
- Loading skeleton and transition animations
- Error handling for failed save requests

</decisions>

<specifics>
## Specific Ideas

- No specific references provided — open to standard approaches for the DCF calculator UI pattern
- The "Data unavailable — enter FCF manually" state should highlight the FCF input field clearly, not just show a generic error

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 06-dcf-calculator*
*Context gathered: 2026-02-26*
