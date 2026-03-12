# Roadmap: Depot Manager

## Milestones

- ✅ **v1.0 MVP** — Phases 1–3.1.1 (shipped 2026-02-25)
- ✅ **v1.1 Analytics** — Phases 4–9 (shipped 2026-02-27)
- ✅ **v2.0 User Experience** — Phases 10–14 (shipped 2026-02-28)
- ✅ **v2.1 Analytics & Polish** — Phases 15–18.1 (shipped 2026-03-06)
- ✅ **v2.2 Housekeeping & Admin** — Phases 19–21 (shipped 2026-03-12)
- 🚧 **v2.3 Deploy & Containerize** — Phases 22–23 (in progress)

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

<details>
<summary>✅ v2.2 Housekeeping & Admin (Phases 19–21) — SHIPPED 2026-03-12</summary>

- [x] Phase 19: Admin User Management — 4/4 plans — completed 2026-03-11
- [x] Phase 20: Bug Fixes — 1/1 plan — completed 2026-03-11
- [x] Phase 21: Documentation — 2/2 plans — completed 2026-03-12

See archive: `.planning/milestones/v2.2-ROADMAP.md`

</details>

### v2.3 Deploy & Containerize (In Progress)

**Milestone Goal:** Make the app deployable with a single `docker compose up` command, with persistent data and clear documentation.

- [x] **Phase 22: Docker Image & Build Infrastructure** - Multi-stage Dockerfile, entrypoint script, admin seed, build config (completed 2026-03-12)
- [ ] **Phase 23: Compose Deployment, Docs & Bug Fix** - docker-compose.yml, named volume, env documentation, FX graph fix

## Phase Details

### Phase 22: Docker Image & Build Infrastructure
**Goal**: A working Docker image can be built and started in isolation — migrations run, admin is seeded, and the app serves on port 3000
**Depends on**: Phase 21
**Requirements**: DOCK-01, DOCK-03, DEPL-01, DEPL-02, DEPL-03, DEPL-04
**Success Criteria** (what must be TRUE):
  1. Running `docker build .` produces an image that starts without errors using `node:24-slim` as the base
  2. On container start, `prisma migrate deploy` runs automatically and exits without error on a fresh database
  3. On first container start, a default admin user is created and can log in at `admin@depot.local`
  4. Container start fails with a clear error message if migration or seed fails (non-zero exit)
  5. The `.dockerignore` file excludes `node_modules`, `.next`, `dev.db`, and `.env` from the build context
**Plans:** 2/2 plans complete

Plans:
- [ ] 22-01-PLAN.md — Codebase prep: standalone output, env-driven auth, seed fix, dependency moves, .dockerignore
- [ ] 22-02-PLAN.md — Dockerfile and entrypoint with Docker build and runtime verification

### Phase 23: Compose Deployment, Docs & Bug Fix
**Goal**: A complete `docker compose up -d` deployment that survives restarts with persistent data, and the FX conversion bug in the performance graph is fixed
**Depends on**: Phase 22
**Requirements**: DOCK-02, DOCK-04, DOCS-01, DOCS-02, DOCS-03, DOCS-04, FIX-01
**Success Criteria** (what must be TRUE):
  1. Running `docker compose up -d` on a fresh clone starts the app at port 3000 with no other commands required
  2. After `docker compose down && docker compose up`, all user data (accounts, depots, transactions) is intact
  3. README contains a Docker deployment section that takes a user from `git clone` to a running app
  4. `.env.example` documents all Docker-relevant environment variables including build-time `NEXT_PUBLIC_APP_URL`
  5. Performance graph shows FX-converted market values for multi-currency depots (matching the values displayed in holdings)
**Plans**: TBD

Plans:
- [ ] 23-01: TBD
- [ ] 23-02: TBD

## Progress

| Phase | Milestone | Plans Complete | Status | Completed |
|-------|-----------|----------------|--------|-----------|
| 1–3.1.1 | v1.0 | 25/25 | Complete | 2026-02-25 |
| 4–9 | v1.1 | 17/17 | Complete | 2026-02-27 |
| 10–14 | v2.0 | 13/13 | Complete | 2026-02-28 |
| 15–18.1 | v2.1 | 18/18 | Complete | 2026-03-06 |
| 19–21 | v2.2 | 7/7 | Complete | 2026-03-12 |
| 22. Docker Image & Build Infrastructure | 2/2 | Complete   | 2026-03-12 | - |
| 23. Compose Deployment, Docs & Bug Fix | v2.3 | 0/? | Not started | - |
