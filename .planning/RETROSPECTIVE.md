# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

---

## Milestone: v1.0 — MVP

**Shipped:** 2026-02-25
**Phases:** 7 | **Plans:** 25 | **Commits:** 124
**Timeline:** 2026-02-22 → 2026-02-25 (4 days)

### What Was Built
- Full auth stack: invite-only registration, email/password login, session persistence (Better Auth + Prisma)
- Multi-depot management: create/rename/delete, per-depot public/private visibility
- Depot sharing: read/write access grants to specific users, "Shared with me" section
- Mobile-first responsive UI: dual-nav pattern (desktop sidebar + mobile bottom nav + Sheet hamburger)
- Stock data cache: Yahoo Finance v3, TTL-based caching, nightly refresh job, graceful N/A degradation
- Transactions & P&L: BUY/SELL log, WACB holdings engine (TDD), P&L calculation, transaction history
- Live ticker search: Yahoo Finance typeahead for BUY, holdings-filter for SELL/DIVIDEND
- Cash & dividend transactions: CASH_IN/CASH_OUT/DIVIDEND types, `computeCashBalance`, CASH row in holdings

### What Worked
- **Wave-based parallel execution** — Plans 01 and 02 in the cash/dividend phase ran in parallel (both ~7 min), saving real time
- **TDD for domain logic** — `computeHoldings` and `computeCashBalance` both built test-first; caught edge cases before UI wiring
- **Decimal phase numbering** — Inserting 01.1, 01.2, 03.1, 03.1.1 cleanly without renumbering; zero planning friction
- **Rule 1 auto-fix pattern** — Agents consistently fixed TypeScript cascade errors from schema changes without prompting; reliable
- **Human verification checkpoints** — Each phase ended with a browser test checkpoint; caught real issues before archival

### What Was Inefficient
- **Wave 1 of 03.1.1 touched overlapping files** — Agents 01 (schema) and 02 (domain logic) both fixed the same downstream files (`page.tsx`, `refresh-stock-cache.ts`) — minor duplication. Could have scoped agent 02 to not touch files outside `holdings.ts`
- **Auth URL env var not documented** — Network access from another device failed due to `BETTER_AUTH_URL=localhost`; not obvious from the codebase. Should document in README

### Patterns Established
- `superRefine` for per-type cross-field Zod validation (established in transactions API, carried to form layer)
- Nullable FK fields guarded with `if (ticker)` before DB relations — prevents FK violations on CASH types
- `amount` (UI semantic) → `price` (DB field) mapping for CASH/DIVIDEND types — preserves schema without semantic confusion
- Cash balance derived from transactions, not a separate column — single source of truth
- `useEffect([transactionType, form])` to reset stale RHF values on type change — prevents invalid submissions

### Key Lessons
1. **Nullable schema changes cascade** — Making a field nullable requires auditing every consumer (serialization, refresh jobs, display components). Budget extra time or create a checklist.
2. **Parallel plan execution only works cleanly when file ownership doesn't overlap** — Group plans by file ownership, not just by wave number, to avoid duplicate fixes.
3. **The `BETTER_AUTH_URL` env var controls where auth API calls go** — Must match the hostname the browser uses, not localhost, when testing from a mobile device on the same network.

### Cost Observations
- Model mix: 100% sonnet (executor + verifier)
- Sessions: ~6 conversations
- Notable: parallel Wave 1 execution with 2 agents saved about 7 minutes of wall time on the largest phase

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Plans | Days | Parallel Waves |
|-----------|--------|-------|------|----------------|
| v1.0 MVP | 7 | 25 | 4 | Yes (03.1.1 Wave 1) |

### Recurring Patterns

- Decimal phases used in every milestone so far — reliable pattern for urgent insertions
- TDD for pure domain logic (computeHoldings, computeCashBalance) — zero regressions after wiring
