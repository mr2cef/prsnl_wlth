# Roadmap: Depot Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–3.1.1 (shipped 2026-02-25)
- ✅ **v1.1 Analytics** — Phases 4–9 (shipped 2026-02-27)
- ✅ **v2.0 User Experience** — Phases 10–14 (shipped 2026-02-28)
- ✅ **v2.1 Analytics & Polish** — Phases 15–18.1 (shipped 2026-03-06)
- 🚧 **v2.2 Housekeeping & Admin** — Phases 19–21 (in progress)

## Phases

<details>
<summary>✅ v1.0 MVP (Phases 1–3.1.1) — SHIPPED 2026-02-25</summary>

- [x] Phase 1: Foundation — 7/7 plans — completed 2026-02-22
- [x] Phase 01.1: Private depot sharing with invited users — 3/3 plans — completed 2026-02-23
- [x] Phase 01.2: Mobile-first layout and UX redesign — 2/2 plans — completed 2026-02-23
- [x] Phase 2: Stock Data Cache — 3/3 plans — completed 2026-02-23
- [x] Phase 3: Transactions & P&L — 3/3 plans — completed 2026-02-24
- [x] Phase 03.1: Stock ticker search when adding transactions — 3/3 plans — completed 2026-02-25
- [x] Phase 03.1.1: Cash & dividend transactions — 4/4 plans — completed 2026-02-25

See archive: `.planning/milestones/v1.0-ROADMAP.md`

</details>

<details>
<summary>✅ v1.1 Analytics (Phases 4–9) — SHIPPED 2026-02-27</summary>

- [x] Phase 4: Holdings KPI Display — 2/2 plans — completed 2026-02-25
- [x] Phase 5: Watchlist — 3/3 plans — completed 2026-02-25
- [x] Phase 05.1: Hybrid Price Caching + Loading States — 4/4 plans — completed 2026-02-26
- [x] Phase 6: DCF Calculator — 3/3 plans — completed 2026-02-26
- [x] Phase 7: Performance Graph — 2/2 plans — completed 2026-02-27
- [x] Phase 8: Dividend Calendar — 2/2 plans — completed 2026-02-27
- [x] Phase 9: UX Polish & Nav Gaps — 1/1 plan — completed 2026-02-27

See archive: `.planning/milestones/v1.1-ROADMAP.md`

</details>

<details>
<summary>✅ v2.0 User Experience (Phases 10–14) — SHIPPED 2026-02-28</summary>

- [x] Phase 10: Foundation Fixes — 3/3 plans — completed 2026-02-28
- [x] Phase 11: Display Enhancements — 3/3 plans — completed 2026-02-28
- [x] Phase 12: Portfolio Dashboard — 3/3 plans — completed 2026-02-28
- [x] Phase 13: Bulk Data Entry and CSV — 3/3 plans — completed 2026-02-28
- [x] Phase 14: v2.0 Cleanup — 1/1 plan — completed 2026-02-28

See archive: `.planning/milestones/v2.0-ROADMAP.md`

</details>

<details>
<summary>✅ v2.1 Analytics & Polish (Phases 15–18.1) — SHIPPED 2026-03-06</summary>

- [x] Phase 15: Returns & Display Foundation — 6/6 plans — completed 2026-03-01
- [x] Phase 16: Performance Graph — 2/2 plans — completed 2026-03-01
- [x] Phase 17: FX Conversion — 3/3 plans — completed 2026-03-01
- [x] Phase 18: Stock Analysis Page — 5/5 plans — completed 2026-03-04
- [x] Phase 18.1: v2.1 Cleanup — 2/2 plans — completed 2026-03-06

See archive: `.planning/milestones/v2.1-ROADMAP.md`

</details>

### 🚧 v2.2 Housekeeping & Admin (In Progress)

**Milestone Goal:** Close remaining todos, document styling conventions, and add user management admin page.

- [ ] **Phase 19: Admin User Management** — Extensible admin shell with user list, create, delete, and password reset
- [ ] **Phase 20: Bug Fixes** — Correct watchlist name display, DCF table column accumulation, and tabular-nums consistency
- [ ] **Phase 21: Documentation** — Style guide and database setup docs written after bugs are fixed

## Phase Details

### Phase 19: Admin User Management
**Goal**: Admin can fully manage the user roster through a dedicated, extensible admin page
**Depends on**: Phase 18.1
**Requirements**: ADMIN-01, ADMIN-02, ADMIN-03, ADMIN-04, ADMIN-05
**Success Criteria** (what must be TRUE):
  1. Admin can navigate to an admin page with a clearly structured layout that has a users section and room for future sections
  2. Admin can see a list of all registered users on the admin page
  3. Admin can create a new user from the admin page
  4. Admin can delete a user from the admin page, and cannot accidentally delete their own account
  5. Admin can reset any user's password, receiving a temporary password to share — the admin never directly sets the final password
**Plans:** 3 plans

Plans:
- [ ] 19-01-PLAN.md — Admin shell layout + user list table
- [ ] 19-02-PLAN.md — Create user dialog + delete user with confirmation
- [ ] 19-03-PLAN.md — Password reset + self-change + forced-change modal

### Phase 20: Bug Fixes
**Goal**: Three specific code-level defects are corrected so the app behaves as designed
**Depends on**: Phase 19
**Requirements**: FIX-01, FIX-02, FIX-03
**Success Criteria** (what must be TRUE):
  1. Watchlist ticker rows display the correct company name sourced from the API (not stale or wrong data)
  2. Changing an input in the DCF sensitivity table regenerates exactly the expected columns — no accumulation of extra columns
  3. All financial figures across holdings, watchlist, dashboard, and transaction views render with `tabular-nums` digit alignment
**Plans**: TBD

### Phase 21: Documentation
**Goal**: Style conventions and database setup are documented in `.planning/` so any developer can orient themselves quickly
**Depends on**: Phase 20
**Requirements**: DOC-01, DOC-02
**Success Criteria** (what must be TRUE):
  1. `.planning/STYLE-GUIDE.md` exists and documents Tailwind/CSS conventions, color palette, and key component patterns used in the app
  2. `.planning/` contains a database setup/migration doc that walks through initialising a fresh clone from zero to running
**Plans**: TBD

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1–3.1.1 | v1.0 | 25/25 | Complete | 2026-02-25 |
| 4–9 | v1.1 | 17/17 | Complete | 2026-02-27 |
| 10–14 | v2.0 | 13/13 | Complete | 2026-02-28 |
| 15–18.1 | v2.1 | 18/18 | Complete | 2026-03-06 |
| 19. Admin User Management | v2.2 | 0/3 | Not started | - |
| 20. Bug Fixes | v2.2 | 0/? | Not started | - |
| 21. Documentation | v2.2 | 0/? | Not started | - |
