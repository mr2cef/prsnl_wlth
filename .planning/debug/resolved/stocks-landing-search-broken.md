---
status: diagnosed
trigger: "Investigate why the ticker search on the /stocks landing page doesn't work."
created: 2026-03-04T00:00:00Z
updated: 2026-03-04T00:00:00Z
---

## Current Focus

hypothesis: debounceRef uses useState instead of useRef, causing every timer update to trigger a re-render that resets the debounce state, and the timer setter (setState) does not store the timeout ID in a ref — so clearTimeout is never called with the right value and the debounce never fires correctly
test: confirmed by reading page.tsx line 20 and lines 26/45
expecting: root cause confirmed
next_action: return diagnosis

## Symptoms

expected: Typing a ticker (e.g. "AAPL") shows search results; selecting one navigates to /stocks/AAPL
actual: Search does not work — no results appear
errors: none reported (silent failure)
reproduction: Go to /stocks, type at least 2 characters in the search input
started: unknown — likely from initial implementation

## Eliminated

- hypothesis: API endpoint /api/stocks/search is missing or broken
  evidence: route.ts exists at src/app/api/stocks/search/route.ts and correctly calls yf.search() with filtering; returns JSON array
  timestamp: 2026-03-04

- hypothesis: showDropdown logic prevents results from rendering
  evidence: showDropdown is set to true in the .then() callback after fetch resolves; rendering condition `showDropdown && query.length >= 2` is correct
  timestamp: 2026-03-04

## Evidence

- timestamp: 2026-03-04
  checked: src/app/(app)/stocks/page.tsx line 20
  found: `const debounceRef = useState<ReturnType<typeof setTimeout> | null>(null);`
  implication: debounceRef is a useState pair [value, setter], NOT a useRef. The setter (debounceRef[1]) is React's setState — calling it schedules a re-render, not storage of the timeout ID in a mutable ref.

- timestamp: 2026-03-04
  checked: src/app/(app)/stocks/page.tsx lines 26 and 45
  found: line 26 calls `clearTimeout(debounceRef[0])` and line 45 calls `debounceRef[1](timer)` (i.e. setState(timer))
  implication: Two compounding problems: (1) calling setState(timer) triggers a component re-render on every keystroke, which may reset other state; (2) the state value read at line 26 (debounceRef[0]) is a stale closure value — it captures the value from the last render, not the current pending timer. This means clearTimeout is either called with null or an old stale ID, so the old timeout is NEVER cancelled.

- timestamp: 2026-03-04
  checked: src/components/ticker-search.tsx line 24
  found: Same bug exists in the reusable TickerSearch component: `const debounceRef = useState<ReturnType<typeof setTimeout> | null>(null);`
  implication: The same pattern is copied into both files.

- timestamp: 2026-03-04
  checked: src/app/api/stocks/search/route.ts
  found: Auth guard on line 11-12 returns 401 if no session
  implication: If user is not authenticated, every fetch returns 401 and the .catch() silently swallows it with setIsSearching(false) — results stay empty. This is a secondary possible failure path but likely not the cause since the user reached /stocks (auth-protected route).

## Resolution

root_cause: |
  Both src/app/(app)/stocks/page.tsx and src/components/ticker-search.tsx use
  `useState` instead of `useRef` to store the debounce timer ID (line 20 in both files).

  `useState` has two critical problems when used this way:
  1. The setter (debounceRef[1](timer)) triggers a React re-render on every keystroke.
     This re-render can interrupt or reset the async fetch flow.
  2. The value read from state (debounceRef[0]) is a stale closure — it reflects the
     value from the PREVIOUS render, not the current pending timer. So clearTimeout()
     at line 26 is called with null (initial value) or an outdated timer ID, meaning
     the old timeout is never cancelled. Multiple overlapping fetch calls fire for
     rapid keystrokes, but they all update state asynchronously and the last .then()
     to resolve "wins" — which may not be the most recent query.

  The net effect: debounce does not work correctly, setState(timer) causes extra
  re-renders that can disrupt the isSearching / showDropdown state machine, and
  results may fail to display even when the API returns data.

fix: Replace `useState` with `useRef` for the timer storage in both files
files_changed:
  - src/app/(app)/stocks/page.tsx (line 20: useState -> useRef, line 26: debounceRef[0] -> debounceRef.current, line 45: debounceRef[1](timer) -> debounceRef.current = timer)
  - src/components/ticker-search.tsx (same three changes)
verification: ""
